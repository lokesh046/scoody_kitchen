"""Knowledge Agent Node - Executes RAG Retrieval & Grounded Answer Synthesis."""

import asyncio
import os
import time
from typing import Any
from langchain_core.runnables import RunnableConfig
from rag.vector_store import vector_store
from memory.knowledge_cache import knowledge_cache
from utils.pet_context import (
    get_user_pets,
    get_pet_context_line,
    is_pet_profile_question,
    match_pet_by_name,
    format_pet_profile_reply,
    is_pet_list_question,
    format_pet_list_reply,
)
from utils.conversation_context import build_history_transcript

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")


async def knowledge_agent_node(state: dict[str, Any], config: RunnableConfig | None = None) -> dict[str, Any]:
    """LangGraph node for static domain knowledge queries (pet care, FAQs, policies)."""
    messages = state.get("messages", [])
    user_query = messages[-1]["content"] if messages else ""

    # 0. FAQ-style knowledge answers are the same for every user UNLESS the user has
    # a registered pet to tailor the answer to, OR this is a follow-up with prior
    # conversation history that could change the answer (e.g. "what about for
    # puppies specifically" means something different depending on what was asked
    # before it) -- so skip the shared cache in either case. A cached answer written
    # for one conversation must never be served verbatim into a different one.
    history_str = build_history_transcript(messages)
    skip_shared_cache = bool(history_str)  # combined with pet_context/profile-match below

    start_cache = time.perf_counter()
    cached, pets = await asyncio.gather(
        knowledge_cache.aget(user_query),
        asyncio.to_thread(get_user_pets, state.get("user_id")),
    )
    pet_context = get_pet_context_line(pets)
    skip_shared_cache = skip_shared_cache or bool(pet_context)
    cache_duration = (time.perf_counter() - start_cache) * 1000.0

    # 0b. "How many pets do I have" / "list my pets" -- an aggregate question
    # about the whole registered-pet list, not any one pet by name. Checked
    # before the single-pet case below since it doesn't need a name match.
    if is_pet_list_question(user_query):
        reply = format_pet_list_reply(pets)
        print(f"📊 [Knowledge Timer] Answered directly from pet list — skipped RAG + LLM entirely", flush=True)
        return {
            "messages": messages + [{"role": "assistant", "content": reply}],
            "context_found": True,
            "sources": ["Hearth & One Pet Profile"],
        }

    # 0c. "Tell me about X" / "explain X" / "weight of X" where X is a registered
    # pet's name is asking about the pet itself, not for grounded knowledge-base
    # content -- answer directly from its profile, skipping RAG + the LLM call
    # entirely (faster, cheaper, and doesn't depend on RAG happening to find
    # nothing for this to work, unlike before). A genuine care/diet question that
    # just happens to mention the pet's name (e.g. "what should I feed Max")
    # still goes through the normal RAG-grounded path below, tailored with
    # pet_context as before.
    if is_pet_profile_question(user_query):
        matched_pet = match_pet_by_name(user_query, pets)
        if matched_pet:
            reply = format_pet_profile_reply(matched_pet)
            print(f"📊 [Knowledge Timer] Answered directly from pet profile — skipped RAG + LLM entirely", flush=True)
            return {
                "messages": messages + [{"role": "assistant", "content": reply}],
                "context_found": True,
                "sources": ["Hearth & One Pet Profile"],
            }

    if cached and not skip_shared_cache:
        print(f"📊 [Knowledge Timer] FAQ cache HIT in {cache_duration:.2f}ms — skipped RAG + LLM entirely", flush=True)
        return {
            "messages": messages + [{"role": "assistant", "content": cached["reply"]}],
            "context_found": True,
            "sources": cached.get("sources", []),
        }

    print(f"📊 [Knowledge Timer] FAQ cache MISS in {cache_duration:.2f}ms (or skipped for a registered pet/follow-up)", flush=True)

    # 1. Retrieve Grounding Docs from Vector Store
    # search_knowledge() is a synchronous, network-bound call (embed the
    # query, then query Pinecone) — running it inline would block the whole
    # event loop for its duration, stalling every other concurrent request.
    # Offload it to a thread so this coroutine actually yields while it waits.
    # (Embedding + Pinecone query each have their own timers in
    # rag/embedder.py and rag/store.py — this one covers the thread-dispatch
    # overhead on top of that too.)
    start_rag = time.perf_counter()
    docs = await asyncio.to_thread(vector_store.search_knowledge, user_query, top_k=3)
    rag_duration = (time.perf_counter() - start_rag) * 1000.0
    print(f"📊 [Knowledge Timer] RAG retrieval (embed + Pinecone + thread dispatch) took {rag_duration:.2f}ms", flush=True)

    # 2. Edge Case Fix #12: Anti-Hallucination Check
    if not docs:
        fallback_reply = (
            "I am Hearth & One's AI Assistant. I don't have specific official information "
            "on that topic in my knowledge base. For safety reasons, please consult our support "
            "team or a licensed veterinarian for specialized guidance."
        )
        return {
            "messages": messages + [{"role": "assistant", "content": fallback_reply}],
            "context_found": False,
            "sources": [],
        }

    # 3. Assemble Context & Generate Grounded Answer
    context_str = "\n\n".join([f"--- [{d['title']}] ---\n{d['content']}" for d in docs])
    sources = [d["title"] for d in docs]

    if GEMINI_API_KEY:
        try:
            from utils.llm_gateway import get_llm_with_fallback
            llm = get_llm_with_fallback(model_name="gemini/gemini-3.1-flash-lite", temperature=0.2)

            pet_str = f"\n\n{pet_context}" if pet_context else ""

            prompt = (
                f"You are Hearth & One's AI Pet Assistant. Answer the customer's question strictly "
                f"using the provided reference context below. Do NOT hallucinate or guess instructions.\n"
                f"CRITICAL: Keep your response short, concise, and direct (maximum 4 sentences or a few short bullet points).\n"
                "If the user's registered pet is given below, tailor the answer to its species/breed/age "
                "where relevant -- but don't force it in if it doesn't apply to this question.\n"
                "If the current question refers back to something earlier in the conversation, resolve it "
                "using the conversation history below.\n"
                f"{pet_str}"
                f"{history_str}\n\n"
                f"Reference Context:\n{context_str}\n\n"
                f"Customer Question: {user_query}"
            )
            # Stream instead of a single blocking ainvoke() call so the graph's
            # astream_events() picks up on_chat_model_stream events and the
            # client sees tokens as they're generated, not one final dump.
            # Merge in the ambient callbacks (e.g. the per-request token
            # cost tracker) explicitly rather than relying on .with_config()
            # to inherit them — verified directly that it doesn't reliably
            # propagate callbacks from the parent graph invocation, which
            # silently undercounted token usage.
            stream_config = {"tags": ["agent_response"], "callbacks": (config or {}).get("callbacks")}
            reply_parts: list[str] = []
            start_llm = time.perf_counter()
            async for chunk in llm.astream(prompt, config=stream_config):
                # `.text` extracts plain text whether Gemini streams a plain
                # string or (as it does today) a list of content blocks —
                # `chunk.content` being a list here was silently crashing
                # this join() on every call, always falling back to a raw
                # reference-doc dump instead of an actual written answer.
                piece = chunk.text if hasattr(chunk, "text") else str(chunk)
                if piece:
                    reply_parts.append(piece)
            llm_duration = (time.perf_counter() - start_llm) * 1000.0
            print(f"📊 [Knowledge Timer] Gemini generation call took {llm_duration:.2f}ms", flush=True)
            reply = "".join(reply_parts)
        except Exception as e:
            print(f"❌ [Agent Exception] knowledge_agent failed: {e}", flush=True)
            import traceback
            traceback.print_exc()
            reply = f"Based on our official reference ({sources[0]}):\n{docs[0]['content']}"
    else:
        reply = f"Based on our official reference ({sources[0]}):\n{docs[0]['content']}"

    if not skip_shared_cache:
        await knowledge_cache.aset(user_query, reply, sources)

    return {
        "messages": messages + [{"role": "assistant", "content": reply}],
        "context_found": True,
        "sources": sources,
    }

"""Shared mechanics for health_agent and knowledge_agent: fetch RAG docs + registered-pet
context concurrently, build a grounded prompt, stream the LLM response. Extracted because
every fix to answer quality this far (pet-context tailoring, conversation-history awareness,
the RAG-miss dead end) had to be applied separately in both agent files -- they were
duplicating this exact shape. commerce_agent.py is deliberately NOT built on this: it's a
tool-calling ReAct loop with no single prompt string or RAG gate, structurally different
enough that sharing this helper would be forced.
"""

import asyncio
import time
from typing import Any

from langchain_core.runnables import RunnableConfig

from rag.vector_store import vector_store
from utils.llm_gateway import get_llm_with_fallback
from utils.pet_context import get_user_pets, get_pet_context_line
from utils.conversation_context import build_history_transcript


def _coerce_text(reply: Any) -> str:
    """Chunks (and the joined reply) can come back as a plain string or a list of content
    blocks depending on the model -- normalize either shape to plain text.
    """
    if isinstance(reply, list):
        parts = []
        for block in reply:
            if isinstance(block, dict) and block.get("type") == "text":
                parts.append(block.get("text", ""))
            elif isinstance(block, str):
                parts.append(block)
            else:
                parts.append(str(block))
        return "".join(parts)
    return str(reply)


async def generate_grounded_reply(
    *,
    messages: list[dict[str, Any]],
    user_id: int | None,
    system_instruction: str,
    rag_top_k: int,
    require_grounding: bool,
    no_context_fallback: str,
    timer_label: str,
    gemini_api_key: str | None,
    config: RunnableConfig | None = None,
    pets: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Returns {"reply": str, "sources": list[str], "docs": list[dict], "grounded": bool}.
    `grounded` is just bool(docs) -- True whenever at least one RAG document backed the
    answer, matching knowledge_agent's original context_found semantics. A reply grounded
    only in history/pet-context (no RAG docs) reports False here even though it's a real
    generated answer, not the fallback -- that distinction doesn't matter to any caller
    today, but callers needing it should check `docs` directly rather than this flag.

    require_grounding=True (knowledge_agent's policy): only calls the LLM if there's
    something to ground the answer in -- RAG docs, conversation history, or pet context.
    Otherwise returns no_context_fallback immediately, same anti-hallucination intent as
    before -- except the check now includes history and pet context, not just docs, so a
    history-resolvable follow-up (e.g. "list that") reaches the LLM instead of dead-ending.

    require_grounding=False (health_agent's policy): always calls the LLM when an API key
    is configured, using RAG/history/pet-context as optional enrichment only -- a brand-new
    question with nothing to ground it in still gets a real generated answer.

    `pets` lets a caller that already fetched the registered-pet list for its own purposes
    (e.g. knowledge_agent's pet-list/pet-profile shortcut checks) pass it in rather than
    this function querying the backend a second time.
    """
    user_query = messages[-1]["content"] if messages else ""
    history_str = build_history_transcript(messages)

    start_rag = time.perf_counter()
    if pets is None:
        docs, pets = await asyncio.gather(
            asyncio.to_thread(vector_store.search_knowledge, user_query, top_k=rag_top_k),
            asyncio.to_thread(get_user_pets, user_id),
        )
    else:
        docs = await asyncio.to_thread(vector_store.search_knowledge, user_query, top_k=rag_top_k)
    rag_duration = (time.perf_counter() - start_rag) * 1000.0
    print(f"📊 [{timer_label} Timer] RAG retrieval (embed + Pinecone + thread dispatch) took {rag_duration:.2f}ms", flush=True)

    pet_context = get_pet_context_line(pets)
    sources = [d["title"] for d in docs] if docs else []

    has_grounding = bool(docs) or bool(history_str) or bool(pet_context)
    if require_grounding and not has_grounding:
        return {"reply": no_context_fallback, "sources": sources, "docs": docs, "grounded": False}

    # When the LLM genuinely can't be reached (no key configured, or the call below
    # raises), quote the first grounding document directly if one was found -- a document
    # is still a real, correct answer even unsummarized -- otherwise fall back to the
    # generic message. Matches knowledge_agent's original behavior for this case.
    llm_unavailable_fallback = (
        f"Based on our official reference ({docs[0]['title']}):\n{docs[0]['content']}" if docs else no_context_fallback
    )

    if not gemini_api_key:
        return {"reply": llm_unavailable_fallback, "sources": sources, "docs": docs, "grounded": bool(docs)}

    context_str = ""
    if docs:
        context_str = "\n\nReference Context:\n" + "\n\n".join(f"--- [{d['title']}] ---\n{d['content']}" for d in docs)
    pet_str = f"\n\n{pet_context}" if pet_context else ""

    prompt = (
        f"{system_instruction}\n"
        f"{pet_str}"
        f"{history_str}"
        f"{context_str}\n\n"
        f"Question: {user_query}"
    )

    try:
        llm = get_llm_with_fallback(model_name="gemini/gemini-3.1-flash-lite", temperature=0.2)
        # Stream instead of a single blocking ainvoke() call so the graph's astream_events()
        # picks up on_chat_model_stream events and the client sees tokens as they're
        # generated, not one final dump. Merge in the ambient callbacks explicitly rather
        # than relying on .with_config() to inherit them -- verified it doesn't reliably
        # propagate callbacks from the parent graph invocation.
        stream_config = {"tags": ["agent_response"], "callbacks": (config or {}).get("callbacks")}
        reply_parts: list[str] = []
        start_llm = time.perf_counter()
        async for chunk in llm.astream(prompt, config=stream_config):
            # `.text` extracts plain text whether Gemini streams a plain string or (as it
            # does today) a list of content blocks -- `chunk.content` being a list here
            # silently crashed this join() on every call, falling back to a canned message
            # instead of an actual written answer.
            piece = chunk.text if hasattr(chunk, "text") else str(chunk)
            if piece:
                reply_parts.append(piece)
        llm_duration = (time.perf_counter() - start_llm) * 1000.0
        print(f"📊 [{timer_label} Timer] Gemini generation call took {llm_duration:.2f}ms", flush=True)
        reply = _coerce_text("".join(reply_parts))
    except Exception as e:
        print(f"❌ [Agent Exception] {timer_label.lower()}_agent failed: {e}", flush=True)
        import traceback
        traceback.print_exc()
        reply = llm_unavailable_fallback

    return {"reply": reply, "sources": sources, "docs": docs, "grounded": bool(docs)}

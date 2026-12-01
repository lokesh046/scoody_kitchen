"""Knowledge Agent Node - Executes RAG Retrieval & Grounded Answer Synthesis."""

import asyncio
import os
import time
from typing import Any
from langchain_core.runnables import RunnableConfig
from memory.knowledge_cache import knowledge_cache
from utils.pet_context import (
    get_user_pets,
    get_pet_context_line,
    is_specific_profile_question,
    match_pet_by_name,
    format_pet_profile_reply,
    is_pet_list_question,
    format_pet_list_reply,
    strip_injected_context,
)
from utils.conversation_context import build_history_transcript
from utils.rag_responder import generate_grounded_reply

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")


async def knowledge_agent_node(state: dict[str, Any], config: RunnableConfig | None = None) -> dict[str, Any]:
    """LangGraph node for static domain knowledge queries (pet care, FAQs, policies)."""
    messages = state.get("messages", [])
    user_query = messages[-1]["content"] if messages else ""
    # The mobile app silently prepends pet context (name/breed/weight) to
    # user_query above -- fine for the LLM prompt below, but it would trip
    # the profile/list intent checks on every message regardless of what was
    # actually asked (see strip_injected_context's docstring), so those checks
    # run against this cleaned version instead.
    asked_query = strip_injected_context(user_query)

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
    if is_pet_list_question(asked_query):
        reply = format_pet_list_reply(pets)
        print(f"📊 [Knowledge Timer] Answered directly from pet list — skipped RAG + LLM entirely", flush=True)
        return {
            "messages": messages + [{"role": "assistant", "content": reply}],
            "context_found": True,
            "sources": ["Hearth & One Pet Profile"],
        }

    # 0c. "Tell me about X" / "what is X's weight" where X is a registered pet's
    # name is asking about the pet itself, not for grounded knowledge-base
    # content -- answer directly from its profile, skipping RAG + the LLM call
    # entirely (faster, cheaper, and doesn't depend on RAG happening to find
    # nothing for this to work, unlike before). A genuine care/diet question that
    # just happens to mention the pet's name (e.g. "what should I feed Max" or
    # "for my dog Max what is a diet plan") still goes through the normal
    # RAG-grounded path below, tailored with pet_context as before --
    # is_specific_profile_question requires the question-opener to directly
    # precede the pet's name, not just appear anywhere in the same message.
    matched_pet = match_pet_by_name(asked_query, pets)
    if matched_pet and is_specific_profile_question(asked_query, matched_pet["name"]):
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

    # 1. Retrieve grounding docs, assemble the prompt, and stream the LLM response --
    # shared mechanics with health_agent, extracted into generate_grounded_reply().
    # require_grounding=True: this agent's anti-hallucination policy -- only answer if
    # there's something to ground it in (RAG docs, conversation history, or pet
    # context), otherwise return the generic fallback. Passing `pets` (already fetched
    # above for the 0b/0c checks) avoids querying the backend for it a second time.
    fallback_reply = (
        "I am Hearth & One's AI Assistant. I don't have specific official information "
        "on that topic in my knowledge base. For safety reasons, please consult our support "
        "team or a licensed veterinarian for specialized guidance."
    )
    result = await generate_grounded_reply(
        messages=messages,
        user_id=state.get("user_id"),
        system_instruction=(
            "You are Hearth & One's AI Pet Assistant. Answer the customer's question strictly "
            "using the provided reference context below. Do NOT hallucinate or guess instructions.\n"
            "CRITICAL: Keep your response short, concise, and direct (maximum 4 sentences or a few short bullet points).\n"
            "If the user's registered pet is given below, tailor the answer to its species/breed/age "
            "where relevant -- but don't force it in if it doesn't apply to this question.\n"
            "If the current question refers back to something earlier in the conversation, resolve it "
            "using the conversation history below."
        ),
        rag_top_k=3,
        require_grounding=True,
        no_context_fallback=fallback_reply,
        timer_label="Knowledge",
        gemini_api_key=GEMINI_API_KEY,
        config=config,
        pets=pets,
    )

    reply = result["reply"]
    sources = result["sources"]

    # not skip_shared_cache here already implies docs were found (it's only False when
    # history_str and pet_context were both falsy, the only way require_grounding's gate
    # could still have been satisfied without them is a non-empty docs list) -- so this
    # reproduces the original "only cache a real, doc-grounded FAQ answer" behavior exactly.
    if not skip_shared_cache:
        await knowledge_cache.aset(user_query, reply, sources)

    return {
        "messages": messages + [{"role": "assistant", "content": reply}],
        "context_found": result["grounded"],
        "sources": sources,
    }

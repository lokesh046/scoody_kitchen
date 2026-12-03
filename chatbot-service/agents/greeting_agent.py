"""Greeting Agent Node - Instant canned reply for plain greetings/small talk.

A bare "hi" has no health/commerce/knowledge content for the RAG pipeline to
match, so knowledge_agent's anti-hallucination fallback ("I don't have
specific official information on that topic...") was firing on every
greeting — technically correct behavior for a real knowledge gap, but wrong
here since there was no real question yet. This node short-circuits before
any RAG lookup or LLM call: a template reply, zero network cost, the same
"cheapest tier first" pattern already used for intent routing
(see agents/supervisor.py's route_intent) and FAQ caching (memory/knowledge_cache.py).
"""

from typing import Any

GREETING_REPLY = (
    "Hi there! 🐾 I'm Hearth & One's AI Pet Assistant. I can help you with:\n"
    "- Our fresh meal recipes and products\n"
    "- Order status and vet bookings\n"
    "- Pet health questions and care tips\n\n"
    "What would you like help with today?"
)


async def greeting_agent_node(state: dict[str, Any]) -> dict[str, Any]:
    """LangGraph node for small talk / greetings. No RAG, no LLM call."""
    messages = state.get("messages", [])
    return {
        "messages": messages + [{"role": "assistant", "content": GREETING_REPLY}],
        "context_found": True,
        "sources": [],
    }

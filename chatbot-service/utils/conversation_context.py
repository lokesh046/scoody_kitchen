"""Turns the session's stored message history into a short transcript for prompts.

health_agent and knowledge_agent build a single string prompt per turn, feeding it
only the latest message -- so a conversation never carries any earlier turns,
breaking even simple follow-ups like "my dog is a golden retriever" then "what
should I feed him". This formats the rest of the history (everything before the
current question, which the caller appends separately) into a bounded transcript
block instead.
"""

from typing import Any

# Bounds how much history is replayed into every prompt -- unbounded growth would
# make a long-running conversation's prompts (and therefore cost/latency) grow
# without limit. 6 messages is the last ~3 exchanges, enough for the kind of
# short-range follow-up ("him", "that", "the other one") users actually rely on.
MAX_HISTORY_MESSAGES = 6


def build_history_transcript(messages: list[dict[str, Any]], max_messages: int = MAX_HISTORY_MESSAGES) -> str:
    """Everything in `messages` except the last one (the current question), as a
    transcript block -- or "" if there's no prior history to include.
    """
    prior = messages[:-1] if messages else []
    if not prior:
        return ""

    recent = prior[-max_messages:]
    lines = []
    for m in recent:
        speaker = "Assistant" if m.get("role") == "assistant" else "User"
        content = (m.get("content") or "").strip()
        if content:
            lines.append(f"{speaker}: {content}")

    if not lines:
        return ""

    return "\n\nConversation so far (for context -- the current question may refer back to this):\n" + "\n".join(lines)


def build_history_langchain_messages(messages: list[dict[str, Any]], max_messages: int = MAX_HISTORY_MESSAGES) -> list[Any]:
    """Same bounded history as build_history_transcript(), as HumanMessage/AIMessage
    objects instead of a text block -- for agents (like commerce_agent) that build a
    real LangChain message list for a tool-calling loop rather than one prompt string.
    """
    from langchain_core.messages import AIMessage, HumanMessage

    prior = messages[:-1] if messages else []
    if not prior:
        return []

    recent = prior[-max_messages:]
    out: list[Any] = []
    for m in recent:
        content = (m.get("content") or "").strip()
        if not content:
            continue
        if m.get("role") == "assistant":
            out.append(AIMessage(content=content))
        else:
            out.append(HumanMessage(content=content))
    return out

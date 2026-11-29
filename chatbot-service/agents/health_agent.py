"""Health Triage Agent Node - Evaluates pet health symptoms with emergency classification & disclaimers."""

import os
from typing import Any
from langchain_core.runnables import RunnableConfig
from utils.rag_responder import generate_grounded_reply

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")

EMERGENCY_KEYWORDS = [
    "severe bleeding",
    "unconscious",
    "seizure",
    "choking",
    "poison",
    "chocolate",
    "grapes",
    "raisins",
    "onion",
    "garlic",
    "cannot breathe",
    "difficulty breathing",
    "collapsed",
    "pale gums",
    "snake bite",
]

MEDICAL_DISCLAIMER = (
    "\n\nMedical Disclaimer: This AI guidance is for informational purposes only and does not "
    "replace professional veterinary examination, diagnosis, or treatment."
)


async def health_agent_node(state: dict[str, Any], config: RunnableConfig | None = None) -> dict[str, Any]:
    """LangGraph node for pet health triage & symptom evaluation."""
    messages = state.get("messages", [])
    user_query = messages[-1]["content"] if messages else ""
    query_lower = user_query.lower()

    # 1. Emergency Symptom Classification Check
    is_emergency = any(kw in query_lower for kw in EMERGENCY_KEYWORDS)
    if is_emergency:
        emergency_reply = (
            "🚨 EMERGENCY VETERINARY ALERT: Your pet appears to be experiencing a critical medical emergency! "
            "Please bring your pet to the nearest emergency veterinary clinic or animal hospital immediately. "
            "Do NOT delay seeking in-person emergency veterinary care!" + MEDICAL_DISCLAIMER
        )
        return {
            "messages": messages + [{"role": "assistant", "content": emergency_reply}],
            "is_emergency": True,
            "sources": ["Hearth & One Emergency Vet Protocol"],
        }

    # 2. Non-Emergency Health Guidance Synthesis -- RAG retrieval, registered-pet
    # context, conversation history, and the LLM streaming call are all shared
    # mechanics with knowledge_agent, extracted into generate_grounded_reply().
    # require_grounding=False: health questions should still get a real generated
    # answer even with nothing to ground them in (RAG/history/pet-context are
    # optional enrichment here, not a gate), unlike knowledge_agent's FAQ answers.
    fallback_reply = (
        "For mild symptoms like minor skin dryness or occasional sneezing, ensure your pet remains "
        "hydrated and rested. If symptoms persist for more than 24 hours, consider booking a vet consultation."
    )
    result = await generate_grounded_reply(
        messages=messages,
        user_id=state.get("user_id"),
        system_instruction=(
            "You are Hearth & One's AI Veterinary Health Advisor. Provide safe, empathetic, "
            "and helpful general pet health guidance for the user's inquiry.\n"
            "CRITICAL: Keep your response short, concise, and direct (maximum 4 sentences or a few short bullet points).\n"
            "If the user's registered pet is given below, tailor the answer to its species/breed/age "
            "where relevant (e.g. portion size, breed-specific risks) -- but don't force it in if it "
            "doesn't apply to this question, and don't mention pets other than the one being asked about.\n"
            "If the current question refers back to something earlier in the conversation (e.g. \"him\", "
            "\"that\", \"the other one\"), resolve it using the conversation history below."
        ),
        rag_top_k=2,
        require_grounding=False,
        no_context_fallback=fallback_reply,
        timer_label="Health",
        gemini_api_key=GEMINI_API_KEY,
        config=config,
    )

    full_reply = result["reply"] + MEDICAL_DISCLAIMER
    sources = result["sources"] or ["Hearth & One Veterinary Guidance"]

    return {
        "messages": messages + [{"role": "assistant", "content": full_reply}],
        "is_emergency": False,
        "sources": sources,
    }

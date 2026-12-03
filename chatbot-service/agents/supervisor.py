"""Supervisor Router Node - Multi-agent Intent Classification Engine powered by ChatLiteLLM."""

import os
import re
from typing import Any
from intent_classifier.classifier import CONFIDENCE_THRESHOLD, classify as classify_locally
from intent_classifier.logging_ import log_routing_decision
from utils.llm_gateway import get_llm_with_fallback

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")

# None of health_agent/commerce_agent/knowledge_agent is a real match for a
# bare "hi" — the training data has zero greeting examples (confirmed: "hi"
# scores ~0.41 locally, below CONFIDENCE_THRESHOLD), so it used to fall
# through to the Gemini tier, which is also forced to pick one of those
# three. It usually landed on knowledge_agent, whose RAG lookup finds
# nothing for "hi" and returns its "I don't have specific official
# information on that topic" fallback — a real answer to a question that
# was never asked. Caught here, before classify_locally even runs, since
# it's cheaper than the sklearn call and removes the misroute at its root
# rather than patching the agent that happened to inherit it.
_GREETING_RE = re.compile(
    r"^(hi+|hey+|hello+|yo+|sup|wassup|what'?s up|howdy|namaste|"
    r"good\s?morning|good\s?afternoon|good\s?evening|good\s?night)"
    r"(\s?(there|team|guys|everyone))?[\s!.,?]*$"
)


def route_intent(query: str) -> str:
    """Classify customer intent to route to greeting_agent, health_agent,
    commerce_agent, or knowledge_agent.

    Tiers, cheapest first: a regex greeting check (no model at all) catches
    plain small talk; then a local scikit-learn classifier (no network
    call, sub-millisecond) handles the common, clearly-worded real
    questions; only a low-confidence result pays for a Gemini
    classification call; a plain keyword match is the last-resort fallback
    if that call also fails. This is what actually removes the "extra
    Gemini call on every single message" cost the graph used to always
    pay — see graph/workflow.py's router_node timer.
    """
    if not query or not query.strip():
        return "knowledge_agent"

    clean_query_for_greeting = query.strip().lower()
    if _GREETING_RE.match(clean_query_for_greeting):
        log_routing_decision(query, "greeting_agent", tier="greeting_keyword")
        return "greeting_agent"

    local_label, local_confidence = classify_locally(query)
    if local_label and local_confidence >= CONFIDENCE_THRESHOLD:
        log_routing_decision(query, local_label, tier="local_classifier", confidence=local_confidence)
        return local_label

    if GEMINI_API_KEY:
        try:
            # reasoning_effort="low": this is a mechanical 3-way classification,
            # the same kind of low-ambiguity decision commerce_agent's ReAct
            # steps already pass this for (see its own comment) — without it,
            # the Hostinger AI Router tier burns its default (much higher)
            # reasoning-token budget on every message the local classifier
            # can't confidently handle, which is most short/ambiguous ones.
            llm = get_llm_with_fallback(
                model_name="gemini/gemini-3.1-flash-lite", temperature=0.0, reasoning_effort="low"
            )
            prompt = (
                "Classify the following customer query into exactly ONE of three category names:\n"
                "1. 'health_agent' (for pet medical symptoms, illness, fever, bleeding, or health concerns)\n"
                "2. 'commerce_agent' (for order status, shipment tracking, product inventory, vet booking, doctor schedules, doctor availability, pet profiles, cancellations, active consultations, or booked appointments)\n"
                "3. 'knowledge_agent' (for store policies, FAQs, return rules, and pet care articles)\n\n"
                f"Customer Query: {query}\n"
                "Return ONLY the category name string ('health_agent', 'commerce_agent', or 'knowledge_agent')."
            )
            response = llm.invoke(prompt)
            raw = response.content if hasattr(response, "content") else str(response)
            clean = raw.strip().lower().replace("'", "").replace('"', "")
            if clean in ["health_agent", "commerce_agent", "knowledge_agent"]:
                log_routing_decision(query, clean, tier="gemini")
                return clean
        except Exception:
            pass

    # Basic fallback string check if LLM API is unavailable
    clean_q = query.lower()
    if any(k in clean_q for k in ["sick", "vomit", "bleeding", "health", "symptom", "rash"]):
        log_routing_decision(query, "health_agent", tier="keyword")
        return "health_agent"
    if any(k in clean_q for k in ["order", "track", "status", "cancel", "product", "vet", "book", "slot", "yes", "confirm", "proceed", "pet", "pets", "doctor", "doctors", "availability", "appointment", "appointments", "consultation", "consultations"]):
        log_routing_decision(query, "commerce_agent", tier="keyword")
        return "commerce_agent"
    log_routing_decision(query, "knowledge_agent", tier="keyword")
    return "knowledge_agent"

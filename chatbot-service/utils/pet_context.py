"""Looks up a logged-in user's registered pets so health/knowledge answers can be
tailored to the actual pet (species, breed, age) instead of a generic answer.

Calls pet-platform-backend's /internal/pets directly -- the backend already has a
first-class "chatbot-service" internal-service identity for exactly this
(app/dependencies/auth.py's verify_internal_service), it just wasn't used yet.
Deliberately NOT going through pet-platform-mcp-server/tools/bookings.py's
get_my_pets: that path exists for the commerce agent's tool-calling loop, which
this isn't -- health/knowledge agents call this directly and synchronously as
part of building their prompt, no extra LLM round-trip for a tool-call decision.
"""

import os
from datetime import datetime, timedelta, timezone

import httpx
import jwt

BACKEND_URL = os.getenv("BACKEND_URL")
CHATBOT_INTERNAL_SECRET = os.getenv("CHATBOT_INTERNAL_SECRET") or os.getenv("INTERNAL_SERVICE_API_KEY")


def _age_str(date_of_birth: str | None) -> str | None:
    if not date_of_birth:
        return None
    try:
        dob = datetime.strptime(date_of_birth, "%Y-%m-%d").date()
    except ValueError:
        return None
    today = datetime.now(timezone.utc).date()
    months = (today.year - dob.year) * 12 + (today.month - dob.month)
    if months < 1:
        return None
    return f"{months} months old" if months < 24 else f"{months // 12} years old"


def get_pet_context_line(user_id: int | None) -> str | None:
    """One short line describing the user's pet(s), or None if unavailable/not applicable.

    Fails silently on any error (missing config, network issue, no pets) -- this is
    a nice-to-have enrichment, never something that should break a health/knowledge
    answer the user is actually waiting on.
    """
    if not user_id or not BACKEND_URL or not CHATBOT_INTERNAL_SECRET:
        return None
    try:
        token = jwt.encode(
            {"iss": "chatbot-service", "exp": datetime.now(timezone.utc) + timedelta(seconds=60)},
            CHATBOT_INTERNAL_SECRET,
            algorithm="HS256",
        )
        resp = httpx.get(
            f"{BACKEND_URL}/internal/pets",
            params={"acting_user_id": user_id},
            headers={"X-Internal-Api-Key": token},
            timeout=3.0,
        )
        resp.raise_for_status()
        pets = resp.json()
    except Exception:
        return None

    if not pets:
        return None

    descriptions = []
    for p in pets[:3]:  # a handful at most -- this is a prompt hint, not a full dump
        parts = [p.get("name") or "a pet", p.get("species"), p.get("breed")]
        age = _age_str(p.get("date_of_birth"))
        if age:
            parts.append(age)
        descriptions.append(", ".join(x for x in parts if x))

    return "The user's registered pet(s): " + "; ".join(descriptions) + "."

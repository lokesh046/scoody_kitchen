"""Looks up a logged-in user's registered pets so chat answers can be tailored to
the actual pet, or answer directly from its profile, instead of a generic reply.

Calls pet-platform-backend's /internal/pets directly -- the backend already has a
first-class "chatbot-service" internal-service identity for exactly this
(app/dependencies/auth.py's verify_internal_service), it just wasn't used until now.
Deliberately NOT going through pet-platform-mcp-server/tools/bookings.py's
get_my_pets: that path exists for the commerce agent's tool-calling loop, which
this isn't -- health/knowledge agents call this directly and synchronously as
part of building their prompt, no extra LLM round-trip for a tool-call decision.
"""

import os
import re
from datetime import datetime, timedelta, timezone
from typing import Any

import httpx
import jwt

BACKEND_URL = os.getenv("BACKEND_URL")
CHATBOT_INTERNAL_SECRET = os.getenv("CHATBOT_INTERNAL_SECRET") or os.getenv("INTERNAL_SERVICE_API_KEY")

# "Tell me about X" / "explain X" / "weight of X" / "how old is X" -- all asking
# for the pet's own profile facts, not a knowledge-base or care question --
# answered directly from registered data (see format_pet_profile_reply), never
# via RAG. Broad on purpose: this only ever fires when match_pet_by_name() below
# ALSO finds a registered pet's name in the same message, so a bare "weight" or
# "breed" elsewhere in a real care question can't misfire this on its own.
_PROFILE_INTENT_RE = re.compile(
    r"\b(tell me about|explain|describe|who is|what is|details?\s+(?:of|about)|"
    r"info(?:rmation)?\s+(?:on|about)|profile\s+(?:of|for)|"
    r"weight|how (?:much|heavy)|breed|gender|how old|birthday|date of birth)\b",
    re.IGNORECASE,
)

# "How many pets do I have" / "list my pets" -- an aggregate question about the
# whole registered-pet list, not any one pet by name.
_PET_LIST_RE = re.compile(
    r"\bhow many (?:pets?|dogs?|cats?)\b|\blist\s+(?:my|all)?\s*pets?\b|"
    r"\bwhat pets?\s+do i have\b|\ball my pets?\b|\bmy pets?\s+list\b",
    re.IGNORECASE,
)

# The mobile app silently prepends "[Context: Active Companion is X, Breed: Y,
# Weight: Zkg] " to every message when a pet is selected (ChatbotScreen.tsx) --
# it's meant purely as grounding for the LLM prompt, never shown to the user.
# But it always contains "Breed:"/"Weight:" and the pet's own name, which is
# exactly what _PROFILE_INTENT_RE and match_pet_by_name() look for -- so every
# single message sent with an active pet selected was matching the profile
# short-circuit below, regardless of what the user actually asked. Strip it
# before running any of the intent/name checks in this module.
_INJECTED_CONTEXT_RE = re.compile(r"^\[Context:[^\]]*\]\s*", re.IGNORECASE)


def strip_injected_context(message: str) -> str:
    """The user's actual question, with the client's silent pet-context prefix
    (if any) removed. Use this for intent/name matching; keep the original
    message (with context intact) for anything sent to the LLM as grounding.
    """
    return _INJECTED_CONTEXT_RE.sub("", message or "")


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


def get_user_pets(user_id: int | None) -> list[dict[str, Any]]:
    """Raw registered-pet records for this user, or [] if unavailable/none.

    Fails silently on any error (missing config, network issue) -- this is a
    nice-to-have enrichment, never something that should break a chat answer
    the user is actually waiting on.
    """
    if not user_id or not BACKEND_URL or not CHATBOT_INTERNAL_SECRET:
        return []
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
        return resp.json() or []
    except Exception:
        return []


def get_pet_context_line(pets: list[dict[str, Any]]) -> str | None:
    """One short line describing the user's pet(s) for tailoring a care/knowledge
    answer, or None if there's nothing to add. Takes the list from get_user_pets()
    rather than a user_id so callers that already fetched it (e.g. to also check
    match_pet_by_name()) don't pay for a second lookup.
    """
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


def is_pet_profile_question(message: str) -> bool:
    """True for "tell me about X" / "explain X" / "describe X" style phrasing --
    asking about the pet itself, not for knowledge-base care/health advice.
    """
    return bool(_PROFILE_INTENT_RE.search(message or ""))


def is_pet_list_question(message: str) -> bool:
    """True for "how many pets do I have" / "list my pets" style phrasing."""
    return bool(_PET_LIST_RE.search(message or ""))


def format_pet_list_reply(pets: list[dict[str, Any]]) -> str:
    """A direct count/listing answer -- no LLM call needed, same reasoning as
    format_pet_profile_reply().
    """
    if not pets:
        return "You don't have any pets registered yet."
    names = ", ".join((p.get("name") or "unnamed") for p in pets)
    if len(pets) == 1:
        return f"You have 1 registered pet: {names}."
    return f"You have {len(pets)} registered pets: {names}."


def match_pet_by_name(message: str, pets: list[dict[str, Any]]) -> dict[str, Any] | None:
    """The first registered pet whose name appears as a whole word in `message`,
    or None. Case-insensitive.
    """
    msg_lower = (message or "").lower()
    for p in pets:
        name = (p.get("name") or "").strip()
        if name and re.search(rf"\b{re.escape(name.lower())}\b", msg_lower):
            return p
    return None


def format_pet_profile_reply(pet: dict[str, Any]) -> str:
    """A direct, factual answer built straight from registered profile fields --
    no LLM call needed, since this is just reciting data we already have.
    """
    name = pet.get("name") or "Your pet"
    species = (pet.get("species") or "").strip()
    breed = (pet.get("breed") or "").strip()
    gender = (pet.get("gender") or "").strip()
    weight = pet.get("weight")
    category = (pet.get("category") or "").strip()
    age = _age_str(pet.get("date_of_birth"))

    descriptor_bits = [b for b in [gender.lower() if gender else None, breed, species.lower() if species else None] if b]
    descriptor = " ".join(descriptor_bits) if descriptor_bits else "pet"

    sentence = f"{name} is a {descriptor}"
    extras = []
    if age:
        extras.append(age)
    if weight:
        extras.append(f"weighs {weight} kg")
    if category:
        extras.append(f"registered as a {category.lower()} pet")
    if extras:
        sentence += " (" + ", ".join(extras) + ")"
    sentence += "."

    return sentence

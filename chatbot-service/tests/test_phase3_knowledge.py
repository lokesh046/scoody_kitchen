import sys
import os
import base64
import json
import pytest
from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient

# Ensure chatbot-service is in sys.path
service_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if service_dir not in sys.path:
    sys.path.insert(0, service_dir)

from main import app
from memory.redis_memory import session_memory
from rag.vector_store import vector_store
from utils.pet_context import format_pet_profile_reply

client = TestClient(app)
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "test_jwt_secret_key_123456789_long_key_for_sha256")


def _make_auth_header(user_id: int = 1) -> dict:
    client.cookies.clear()
    try:
        import jwt
        token = jwt.encode({"sub": str(user_id), "role": "customer", "type": "access"}, JWT_SECRET_KEY, algorithm="HS256")
    except Exception:
        header = base64.b64encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode()).decode().rstrip("=")
        payload = base64.b64encode(json.dumps({"sub": str(user_id), "role": "customer", "type": "access"}).encode()).decode().rstrip("=")
        token = f"{header}.{payload}.sig"
    client.cookies.set("access_token", token)
    return {}


def test_knowledge_rag_retrieval_grounded_answer():
    # Query matching Return Policy
    headers = _make_auth_header()
    mock_doc = {
        "doc_id": "policy-01",
        "title": "Return & Refund Policy",
        "content": "Our return policy for unopened items allows returns within 30 days.",
        "category": "policy"
    }
    with patch.object(vector_store, "search_knowledge", return_value=[mock_doc]):
        response = client.post(
            "/chat",
            headers=headers,
            json={
                "message": "What is your return policy for unopened items?",
                "session_id": "test_sess_001",
            },
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "success"
        assert "return" in data["reply"].lower() or "days" in data["reply"].lower()
        assert len(data["sources"]) > 0
        assert "Return & Refund Policy" in data["sources"][0]


def test_knowledge_rag_anti_hallucination_out_of_scope():
    # Query completely unrelated to pets or store policies
    headers = _make_auth_header()
    with patch.object(vector_store, "search_knowledge", return_value=[]):
        response = client.post(
            "/chat",
            headers=headers,
            json={
                "message": "How do I replace a flat tire on a Toyota Camry?",
                "session_id": "test_sess_002",
            },
        )
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "success"
        assert "don't have specific official information" in data["reply"] or "AI Assistant" in data["reply"]
        assert len(data["sources"]) == 0


def test_knowledge_how_to_question_not_misrouted_by_injected_pet_context():
    # Regression: the mobile app silently prepends "[Context: Active Companion
    # is X, Breed: Y, Weight: Zkg] " to every message when a pet is selected
    # (ChatbotScreen.tsx). That prefix's literal "Breed:"/"Weight:" and the
    # pet's own name used to trip knowledge_agent's pet-profile short-circuit
    # on every single message regardless of what was actually asked -- e.g.
    # "how to add pet prescriptions" got answered with the pet's profile facts
    # instead of a real answer.
    headers = _make_auth_header()
    mock_pet = {
        "name": "Blue",
        "species": "Dog",
        "breed": "Labrador Retriever",
        "gender": "female",
        "weight": 9.0,
        "category": "sporting",
        "date_of_birth": "2016-01-01",
    }
    canned_profile_reply = format_pet_profile_reply(mock_pet)
    mock_doc = {
        "doc_id": "faq-01",
        "title": "Adding Prescriptions",
        "content": "Open your pet's profile, tap Health Records, then Add Prescription.",
        "category": "faq",
    }
    with patch("agents.knowledge_agent.get_user_pets", return_value=[mock_pet]), \
         patch.object(vector_store, "search_knowledge", return_value=[mock_doc]):
        response = client.post(
            "/chat",
            headers=headers,
            json={
                "message": (
                    "[Context: Active Companion is Blue, Breed: Labrador Retriever, "
                    "Weight: 9kg] How to add pet prescriptions"
                ),
                "session_id": "test_sess_pet_context_003",
            },
        )
        assert response.status_code == 200
        data = response.json()
        assert data["reply"] != canned_profile_reply
        assert data["sources"] != ["Hearth & One Pet Profile"]


def test_knowledge_diet_question_naming_pet_not_misrouted_to_profile():
    # Regression: a genuine care question that both names the pet AND contains
    # "what is" ("for my dog blue what is a diet plan") used to trip the
    # profile short-circuit too -- the old regex matched "what is" anywhere in
    # the message, not only when it directly asked about the pet's own
    # identity. "what is Blue's weight" (a real identity lookup) must still
    # short-circuit; "what is a diet plan" (a real care question that happens
    # to name the pet) must not.
    headers = _make_auth_header()
    mock_pet = {
        "name": "Blue",
        "species": "Dog",
        "breed": "Labrador Retriever",
        "gender": "female",
        "weight": 9.0,
        "category": "sporting",
        "date_of_birth": "2016-01-01",
    }
    canned_profile_reply = format_pet_profile_reply(mock_pet)
    mock_doc = {
        "doc_id": "breed-01",
        "title": "Labrador Retriever Breed Guide",
        "content": "Labs need a balanced diet and portion control to avoid obesity.",
        "category": "breed_guide",
    }
    with patch("agents.knowledge_agent.get_user_pets", return_value=[mock_pet]), \
         patch.object(vector_store, "search_knowledge", return_value=[mock_doc]):
        response = client.post(
            "/chat",
            headers=headers,
            json={
                "message": "for my dog blue what is a diet plan",
                "session_id": "test_sess_pet_context_004",
            },
        )
        assert response.status_code == 200
        data = response.json()
        assert data["reply"] != canned_profile_reply
        assert data["sources"] != ["Hearth & One Pet Profile"]


def test_redis_session_memory_multi_turn_and_purge():
    sess_id = "test_sess_multi_001"
    headers = _make_auth_header()
    
    # 1. Clear session
    session_memory.clear_session(sess_id)
    assert len(session_memory.get_history(sess_id)) == 0

    # 2. Turn 1
    response1 = client.post("/chat", headers=headers, json={"message": "Do you offer dog food?", "session_id": sess_id})
    assert response1.status_code == 200
    history1 = session_memory.get_history(sess_id)
    assert len(history1) == 2  # user + assistant

    # 3. Turn 2
    response2 = client.post("/chat", headers=headers, json={"message": "Is it returnable if opened?", "session_id": sess_id})
    assert response2.status_code == 200
    history2 = session_memory.get_history(sess_id)
    assert len(history2) == 4  # 2 user + 2 assistant

    # 4. Purge endpoint
    del_res = client.delete(f"/chat/session/{sess_id}")
    assert del_res.status_code == 200
    assert len(session_memory.get_history(sess_id)) == 0

"""Covers the logout-revocation bug: RedisCacheManager's per-process fallback can
miss a revocation across worker processes during a Redis outage, and can forget it
again once Redis reconnects. app/core/token_revocation.py is supposed to close both
gaps with a host-shared file store. These tests simulate the three scenarios asked
for: an outage, multiple worker processes, and Redis recovering afterward.
"""
import json
import os

import pytest

from app.core.cache import RedisCacheManager
from app.core import token_revocation

GOOD_REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
# Nothing listens here -- used to deterministically reproduce "Redis is down"
# without touching the real shared Redis instance other tests rely on.
BAD_REDIS_URL = "redis://localhost:6399/0"


def _worker(redis_url: str) -> RedisCacheManager:
    """A RedisCacheManager standing in for one worker process's own cache instance.
    Each real worker process gets its own such object; this just makes several of
    them inside one test process so we can simulate more than one worker."""
    old = os.environ.get("REDIS_URL")
    os.environ["REDIS_URL"] = redis_url
    try:
        return RedisCacheManager(default_ttl_seconds=60)
    finally:
        if old is None:
            os.environ.pop("REDIS_URL", None)
        else:
            os.environ["REDIS_URL"] = old


@pytest.fixture
def isolated_store(tmp_path, monkeypatch):
    """Point the shared revocation file at a throwaway path so tests don't read or
    pollute the real default file, and don't interfere with each other."""
    store_path = tmp_path / "revoked_access_tokens.json"
    monkeypatch.setattr(token_revocation, "STORE_PATH", str(store_path))
    return store_path


def test_outage_revocation_is_still_enforced(isolated_store, monkeypatch):
    """Logout happens while Redis is down: the token must still show as revoked."""
    worker = _worker(BAD_REDIS_URL)
    assert worker.redis_active is False  # sanity: this worker really can't reach Redis
    monkeypatch.setattr(token_revocation, "cache", worker)

    token_revocation.revoke_access_token("tok-outage", ttl_seconds=60)

    assert token_revocation.is_access_token_revoked("tok-outage") is True


def test_other_worker_sees_revocation_during_outage(isolated_store, monkeypatch):
    """Two separate worker processes (two separate cache instances sharing only the
    on-disk store, not Redis or each other's memory) both can't reach Redis. Worker A
    logs a user out; worker B -- which never touched its own fallback for this key,
    and has no Redis to check either -- must still treat the token as revoked."""
    worker_a = _worker(BAD_REDIS_URL)
    worker_b = _worker(BAD_REDIS_URL)
    assert worker_a is not worker_b
    assert worker_a.redis_active is False and worker_b.redis_active is False

    monkeypatch.setattr(token_revocation, "cache", worker_a)
    token_revocation.revoke_access_token("tok-cross-worker", ttl_seconds=60)

    # Confirm this genuinely isn't visible via worker B's own process memory --
    # the file is doing the work, not some accidental shared state.
    assert worker_a.fallback.get("blacklist:access:tok-cross-worker") == "revoked"
    assert worker_b.fallback.get("blacklist:access:tok-cross-worker") is None

    monkeypatch.setattr(token_revocation, "cache", worker_b)
    assert token_revocation.is_access_token_revoked("tok-cross-worker") is True


def test_revocation_survives_redis_recovery(isolated_store, monkeypatch):
    """Revoke while Redis is down, then Redis comes back online. The entry was only
    ever written to the shared file (Redis itself never received it) -- it must
    still be enforced, not silently forgotten the moment Redis reconnects."""
    worker = _worker(BAD_REDIS_URL)
    monkeypatch.setattr(token_revocation, "cache", worker)
    token_revocation.revoke_access_token("tok-recovery", ttl_seconds=60)
    assert token_revocation.is_access_token_revoked("tok-recovery") is True

    # Redis "comes back": point the same worker at the real local Redis and force a
    # reconnect (bypassing the 30s backoff, as the real logic would after
    # RECONNECT_INTERVAL_SECONDS elapses on its own).
    os.environ["REDIS_URL"] = GOOD_REDIS_URL
    try:
        worker._init_redis()
    finally:
        os.environ.pop("REDIS_URL", None)
    assert worker.redis_active is True

    # Confirm the gap this is testing actually exists: Redis has no record of this
    # token, since it was written only during the outage.
    assert worker.get("blacklist:access:tok-recovery") is None
    # ...yet the revocation must still be enforced via the shared file.
    assert token_revocation.is_access_token_revoked("tok-recovery") is True


def test_revocation_visible_immediately_when_redis_is_healthy(isolated_store, monkeypatch):
    """Sanity check: the normal, no-outage path still works exactly as before --
    a revocation recorded while Redis is up is visible right away via Redis itself."""
    worker = _worker(GOOD_REDIS_URL)
    assert worker.redis_active is True
    monkeypatch.setattr(token_revocation, "cache", worker)

    token_revocation.revoke_access_token("tok-healthy", ttl_seconds=60)

    assert worker.get("blacklist:access:tok-healthy") == "revoked"
    assert token_revocation.is_access_token_revoked("tok-healthy") is True
    worker.delete("blacklist:access:tok-healthy")


def test_non_positive_ttl_is_a_no_op(isolated_store, monkeypatch):
    """A token with no time left (ttl_seconds <= 0) isn't worth recording -- it
    would already fail JWT expiry on its own -- and must not be written at all."""
    worker = _worker(BAD_REDIS_URL)
    monkeypatch.setattr(token_revocation, "cache", worker)

    token_revocation.revoke_access_token("tok-already-expired", ttl_seconds=0)

    assert token_revocation.is_access_token_revoked("tok-already-expired") is False
    assert not isolated_store.exists()


def test_expired_entry_is_pruned_from_the_file(isolated_store, monkeypatch):
    """Once a revocation's TTL has elapsed, it must stop being reported as revoked,
    and must be dropped from the file (not kept around forever)."""
    worker = _worker(BAD_REDIS_URL)
    monkeypatch.setattr(token_revocation, "cache", worker)

    # Write it already-expired by backdating the expiry directly (faster/more
    # deterministic than sleeping past a real TTL).
    token_revocation._file_mark_revoked("tok-stale", token_revocation._now() - 1)

    assert token_revocation.is_access_token_revoked("tok-stale") is False

    # Writing a second entry re-reads and re-persists the file, pruning the stale one.
    token_revocation.revoke_access_token("tok-fresh", ttl_seconds=60)
    stored = json.loads(isolated_store.read_text())
    assert "tok-stale" not in stored
    assert "tok-fresh" in stored

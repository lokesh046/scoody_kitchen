"""Access-token revocation that survives a Redis outage and a Redis recovery.

`RedisCacheManager` (app/core/cache.py) falls back to a per-process `InMemoryTTLCache`
whenever Redis is unreachable. That's fine for ordinary caching, where a miss just
costs a rebuild. It is not fine for logout: a revocation written to that fallback
during an outage has two gaps --

1. **Other worker processes never see it.** Each gunicorn/uvicorn worker has its own
   Python process memory, so a revocation written to worker A's in-memory fallback is
   invisible to worker B. A token that was just logged out would keep working on any
   request that happens to land on a different worker.
2. **It's forgotten once Redis itself recovers.** `RedisCacheManager.get()` only
   consults the in-memory fallback when Redis is currently unreachable. Once Redis
   reconnects, `get()` goes back to reading only from Redis -- which never received
   the revocation that was written during the outage -- so even the *same* worker
   that recorded the revocation starts treating the token as valid again.

Both gaps exist because per-process memory isn't actually shared, and Redis -- the
one thing that is shared -- was unavailable at the moment the revocation needed to be
recorded. The fix adds a second, durable record that genuinely is shared across the
worker processes of one host: a small JSON file on local disk, guarded by a file lock
so concurrent writers can't corrupt it. Redis stays the fast path; the file is always
written too and always consulted, so neither gap above can lose a revocation.

Limitation: the file is shared across the workers of *one host* (the same container
filesystem), not across multiple hosts. If this backend is ever scaled across several
machines without a shared volume for REVOCATION_STORE_PATH, a revocation written on
host A during a simultaneous Redis outage would not be visible to host B until Redis
recovers and both hosts reconnect to it. Point REVOCATION_STORE_PATH at a shared
volume to close that gap too.
"""
import json
import logging
import os
import tempfile
import time

from app.core.cache import cache

logger = logging.getLogger(__name__)

try:
    import fcntl
    _HAS_FLOCK = True
except ImportError:  # pragma: no cover - POSIX only; this app deploys on Linux containers
    fcntl = None  # type: ignore[assignment]
    _HAS_FLOCK = False

STORE_PATH = os.getenv(
    "REVOCATION_STORE_PATH",
    os.path.join(tempfile.gettempdir(), "hearth_revoked_access_tokens.json"),
)

_BLACKLIST_PREFIX = "blacklist:access:"


def _now() -> float:
    return time.time()


def _read_store(fh) -> dict[str, float]:
    """Read + parse the store, dropping anything already expired."""
    fh.seek(0)
    raw = fh.read()
    if not raw:
        return {}
    try:
        data = json.loads(raw)
    except ValueError:
        # Corrupt file (e.g. a crash mid-write before fsync). Treat as empty rather
        # than raising -- losing already-recorded revocations here is no worse than
        # a Redis outage already is, and refusing to serve auth checks at all would
        # be far worse.
        return {}
    if not isinstance(data, dict):
        return {}
    now = _now()
    return {k: v for k, v in data.items() if isinstance(v, (int, float)) and v > now}


def _write_store(fh, data: dict[str, float]) -> None:
    fh.seek(0)
    fh.truncate()
    fh.write(json.dumps(data))
    fh.flush()
    os.fsync(fh.fileno())


def _ensure_store_exists() -> None:
    # "r+" (no O_CREAT) fails on a missing file, and "a+" forces every write to EOF
    # regardless of seek() -- neither is usable directly for a locked read-modify-write.
    # Create the file first (no-op if it already exists), then always open with "r+".
    try:
        fd = os.open(STORE_PATH, os.O_CREAT | os.O_EXCL, 0o600)
        os.close(fd)
    except FileExistsError:
        pass


def _file_mark_revoked(token_hash: str, expires_at: float) -> None:
    _ensure_store_exists()
    with open(STORE_PATH, "r+") as fh:
        if _HAS_FLOCK:
            fcntl.flock(fh.fileno(), fcntl.LOCK_EX)
        try:
            data = _read_store(fh)
            data[token_hash] = expires_at
            _write_store(fh, data)
        finally:
            if _HAS_FLOCK:
                fcntl.flock(fh.fileno(), fcntl.LOCK_UN)


def _file_is_revoked(token_hash: str) -> bool:
    if not os.path.exists(STORE_PATH):
        return False
    with open(STORE_PATH, "r+") as fh:
        if _HAS_FLOCK:
            fcntl.flock(fh.fileno(), fcntl.LOCK_SH)
        try:
            data = _read_store(fh)
        finally:
            if _HAS_FLOCK:
                fcntl.flock(fh.fileno(), fcntl.LOCK_UN)
    return token_hash in data


def revoke_access_token(token_hash: str, ttl_seconds: int) -> None:
    """Record a revocation so `is_access_token_revoked` sees it from any worker
    process on this host, whether or not Redis is reachable right now, and whether
    or not Redis later reconnects without ever learning about this entry."""
    if ttl_seconds <= 0:
        return
    cache.set(f"{_BLACKLIST_PREFIX}{token_hash}", "revoked", ttl_seconds=ttl_seconds)
    try:
        _file_mark_revoked(token_hash, _now() + ttl_seconds)
    except OSError as exc:
        logger.warning("Could not persist revocation to shared store: %s", exc)


def is_access_token_revoked(token_hash: str) -> bool:
    """True if this token was revoked, whether that revocation is currently visible
    in Redis, or only ever made it to the shared on-disk fallback."""
    if cache.get(f"{_BLACKLIST_PREFIX}{token_hash}"):
        return True
    try:
        return _file_is_revoked(token_hash)
    except OSError as exc:
        logger.warning("Could not read shared revocation store: %s", exc)
        return False

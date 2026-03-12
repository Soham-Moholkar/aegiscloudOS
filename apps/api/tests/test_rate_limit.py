from __future__ import annotations

import importlib

import pytest
from services.telemetry.rate_limit import InMemoryRateLimiter, RedisRateLimiter, get_rate_limiter


class FakeRedisClient:
    def __init__(self) -> None:
        self.counts: dict[str, int] = {}
        self.ttls: dict[str, int] = {}

    def incr(self, key: str) -> int:
        self.counts[key] = self.counts.get(key, 0) + 1
        return self.counts[key]

    def ttl(self, key: str) -> int:
        return self.ttls.get(key, -1)

    def expire(self, key: str, seconds: int) -> bool:
        self.ttls[key] = seconds
        return True


def test_in_memory_rate_limiter_blocks_when_limit_is_exceeded() -> None:
    limiter = InMemoryRateLimiter()

    assert limiter.hit("tenant:publishable", limit=1, window_seconds=60) == (True, 0)
    allowed, retry_after = limiter.hit("tenant:publishable", limit=1, window_seconds=60)

    assert allowed is False
    assert retry_after > 0


def test_redis_rate_limiter_uses_fixed_window_counter() -> None:
    limiter = RedisRateLimiter(
        "redis://unused",
        client=FakeRedisClient(),
        fallback=InMemoryRateLimiter(),
    )

    assert limiter.hit("project:secret", limit=1, window_seconds=60) == (True, 0)
    allowed, retry_after = limiter.hit("project:secret", limit=1, window_seconds=60)

    assert allowed is False
    assert retry_after == 60


def test_get_rate_limiter_falls_back_when_redis_is_unavailable(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    get_rate_limiter.cache_clear()

    def _raise_import_error(_name: str) -> object:
        raise ImportError("redis unavailable")

    monkeypatch.setattr(importlib, "import_module", _raise_import_error)
    limiter = get_rate_limiter("redis://localhost:6379/0")

    assert isinstance(limiter, InMemoryRateLimiter)
    get_rate_limiter.cache_clear()

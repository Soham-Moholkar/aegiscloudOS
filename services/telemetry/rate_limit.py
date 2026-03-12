"""Rate limiting primitives with Redis-first behavior and local fallback."""

from __future__ import annotations

import importlib
import time
from collections import defaultdict, deque
from functools import lru_cache
from threading import Lock
from typing import Protocol


class RateLimiter(Protocol):
    def hit(
        self,
        key: str,
        *,
        limit: int,
        window_seconds: int = 60,
    ) -> tuple[bool, int]: ...


class InMemoryRateLimiter:
    def __init__(self) -> None:
        self._events: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def hit(
        self,
        key: str,
        *,
        limit: int,
        window_seconds: int = 60,
    ) -> tuple[bool, int]:
        now = time.monotonic()
        with self._lock:
            bucket = self._events[key]
            while bucket and bucket[0] <= now - window_seconds:
                bucket.popleft()

            if len(bucket) >= limit:
                retry_after = max(1, int(window_seconds - (now - bucket[0])))
                return False, retry_after

            bucket.append(now)
            return True, 0


class RedisRateLimiter:
    def __init__(
        self,
        redis_url: str,
        *,
        client: object | None = None,
        fallback: RateLimiter | None = None,
    ) -> None:
        self._redis_url = redis_url
        self._client = client or self._create_client(redis_url)
        self._fallback = fallback or InMemoryRateLimiter()

    def _create_client(self, redis_url: str) -> object:
        redis_module = importlib.import_module("redis")
        from_url = getattr(redis_module, "from_url", None)
        if callable(from_url):
            return from_url(redis_url, decode_responses=True)

        redis_class = redis_module.Redis
        return redis_class.from_url(redis_url, decode_responses=True)

    def hit(
        self,
        key: str,
        *,
        limit: int,
        window_seconds: int = 60,
    ) -> tuple[bool, int]:
        try:
            now = int(time.time())
            bucket = now // window_seconds
            bucket_key = f"aegis:ratelimit:{window_seconds}:{bucket}:{key}"
            client = self._client
            count = int(client.incr(bucket_key))
            ttl = int(client.ttl(bucket_key))
            if ttl < 0:
                client.expire(bucket_key, window_seconds)
                ttl = window_seconds

            if count > limit:
                return False, max(1, ttl)
            return True, 0
        except Exception:
            return self._fallback.hit(key, limit=limit, window_seconds=window_seconds)


@lru_cache
def get_rate_limiter(redis_url: str | None) -> RateLimiter:
    if redis_url:
        try:
            return RedisRateLimiter(redis_url)
        except Exception:
            return InMemoryRateLimiter()
    return InMemoryRateLimiter()


def reset_rate_limiter_cache() -> None:
    get_rate_limiter.cache_clear()

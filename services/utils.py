"""Shared Python utilities for backend services."""

from __future__ import annotations

import re
from datetime import UTC, datetime
from uuid import uuid4

_NON_SLUG = re.compile(r"[^a-z0-9]+")


def utcnow() -> datetime:
    return datetime.now(UTC)


def ensure_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


def uuid_str() -> str:
    return str(uuid4())


def slugify(value: str) -> str:
    candidate = _NON_SLUG.sub("-", value.strip().lower()).strip("-")
    return candidate or uuid_str()[:8]

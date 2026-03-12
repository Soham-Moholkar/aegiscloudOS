"""Authentication, sessions, and API key helpers."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from services.auth.models import ApiKey, ApiKeyKind, AuthSession
from services.utils import ensure_utc, utcnow

PUBLISHABLE_KEY_PREFIX = "agp_live_"
SECRET_KEY_PREFIX = "ags_live_"
SESSION_TOKEN_PREFIX = "agsess_"


@dataclass(slots=True)
class IssuedApiKey:
    model: ApiKey
    raw_key: str


@dataclass(slots=True)
class IssuedSession:
    model: AuthSession
    raw_token: str


def _digest(raw_value: str, signing_secret: str) -> str:
    return hmac.new(
        signing_secret.encode("utf-8"),
        raw_value.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()


def _default_scopes(kind: ApiKeyKind) -> list[str]:
    if kind is ApiKeyKind.PUBLISHABLE:
        return ["ingest:web"]
    return ["ingest:server", "metrics:write"]


def create_session(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    subject_id: str,
    subject_email: str | None,
    scopes: list[str],
    signing_secret: str,
    ttl_minutes: int,
) -> IssuedSession:
    raw_token = f"{SESSION_TOKEN_PREFIX}{secrets.token_urlsafe(24)}"
    auth_session = AuthSession(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        subject_id=subject_id,
        subject_email=subject_email,
        token_hash=_digest(raw_token, signing_secret),
        scopes=scopes,
        expires_at=utcnow() + timedelta(minutes=ttl_minutes),
        last_seen_at=utcnow(),
        is_active=True,
    )
    session.add(auth_session)
    session.flush()
    return IssuedSession(model=auth_session, raw_token=raw_token)


def verify_session_token(
    session: Session, *, raw_token: str, signing_secret: str
) -> AuthSession | None:
    token_hash = _digest(raw_token, signing_secret)
    auth_session = session.scalar(select(AuthSession).where(AuthSession.token_hash == token_hash))
    if auth_session is None or not auth_session.is_active:
        return None
    if ensure_utc(auth_session.expires_at) <= utcnow():
        return None

    auth_session.last_seen_at = utcnow()
    session.flush()
    return auth_session


def deactivate_session(
    session: Session, *, raw_token: str, signing_secret: str
) -> AuthSession | None:
    auth_session = verify_session_token(
        session,
        raw_token=raw_token,
        signing_secret=signing_secret,
    )
    if auth_session is None:
        return None
    auth_session.is_active = False
    session.flush()
    return auth_session


def has_scope(subject_scopes: list[str], required_scope: str) -> bool:
    return required_scope in subject_scopes or "admin:*" in subject_scopes


def issue_api_key(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    key_kind: ApiKeyKind,
    label: str,
    created_by_subject: str,
    scopes: list[str] | None,
    signing_secret: str,
) -> IssuedApiKey:
    prefix = PUBLISHABLE_KEY_PREFIX if key_kind is ApiKeyKind.PUBLISHABLE else SECRET_KEY_PREFIX
    raw_key = f"{prefix}{secrets.token_urlsafe(24)}"
    resolved_scopes = scopes or _default_scopes(key_kind)

    api_key = ApiKey(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        key_kind=key_kind,
        label=label,
        key_prefix=raw_key[:16],
        key_hash=_digest(raw_key, signing_secret),
        scopes=resolved_scopes,
        created_by_subject=created_by_subject,
        is_active=True,
    )
    session.add(api_key)
    session.flush()
    return IssuedApiKey(model=api_key, raw_key=raw_key)


def validate_api_key(
    session: Session,
    *,
    raw_key: str,
    expected_kind: ApiKeyKind | None,
    signing_secret: str,
) -> ApiKey | None:
    key_hash = _digest(raw_key, signing_secret)
    api_key = session.scalar(select(ApiKey).where(ApiKey.key_hash == key_hash))
    if api_key is None or not api_key.is_active:
        return None
    if expected_kind is not None and api_key.key_kind is not expected_kind:
        return None

    api_key.last_used_at = utcnow()
    session.flush()
    return api_key

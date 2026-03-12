"""Authentication, sessions, and API key helpers."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from services.auth.models import (
    ApiKey,
    ApiKeyKind,
    AuthRole,
    AuthSession,
    AuthSource,
    IdentityUser,
    PermissionDefinition,
    PermissionScope,
    WorkspaceMembership,
)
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


SYSTEM_PERMISSION_DEFINITIONS = [
    {
        "permission_key": "portal:read",
        "title": "Portal read",
        "description": "Read authenticated portal surfaces.",
        "scope": PermissionScope.PROJECT,
    },
    {
        "permission_key": "portal:write",
        "title": "Portal write",
        "description": "Create communication items and write portal changes.",
        "scope": PermissionScope.PROJECT,
    },
    {
        "permission_key": "admin:keys",
        "title": "API key administration",
        "description": "Create and rotate project API keys.",
        "scope": PermissionScope.PROJECT,
    },
    {
        "permission_key": "audit:export",
        "title": "Audit export",
        "description": "Export audit and change history.",
        "scope": PermissionScope.PROJECT,
    },
    {
        "permission_key": "approvals:write",
        "title": "Approvals write",
        "description": "Approve or reject operational actions.",
        "scope": PermissionScope.PROJECT,
    },
]


SYSTEM_ROLES = [
    {
        "role_key": "client_admin",
        "title": "Client admin",
        "description": "Client-facing project administrator.",
        "permission_keys": ["portal:read", "portal:write", "admin:keys", "audit:export"],
    },
    {
        "role_key": "operator_lead",
        "title": "Operator lead",
        "description": "AegisCloud operator with approval authority.",
        "permission_keys": [
            "portal:read",
            "portal:write",
            "admin:keys",
            "audit:export",
            "approvals:write",
        ],
    },
]


def ensure_auth_catalog(session: Session) -> None:
    for permission in SYSTEM_PERMISSION_DEFINITIONS:
        existing_permission = session.scalar(
            select(PermissionDefinition).where(
                PermissionDefinition.permission_key == permission["permission_key"]
            )
        )
        if existing_permission is None:
            session.add(PermissionDefinition(**permission))

    session.flush()

    for role in SYSTEM_ROLES:
        existing_role = session.scalar(
            select(AuthRole).where(AuthRole.role_key == role["role_key"])
        )
        if existing_role is None:
            session.add(AuthRole(**role))
            continue
        existing_role.title = role["title"]
        existing_role.description = role["description"]
        existing_role.permission_keys = role["permission_keys"]
        existing_role.is_system = True

    session.flush()


def get_or_create_identity_user(
    session: Session,
    *,
    email: str,
    full_name: str,
    auth_source: AuthSource,
    is_demo: bool,
) -> IdentityUser:
    existing_user = session.scalar(select(IdentityUser).where(IdentityUser.email == email))
    if existing_user is not None:
        existing_user.full_name = full_name
        existing_user.auth_source = auth_source
        existing_user.is_demo = is_demo
        existing_user.is_active = True
        session.flush()
        return existing_user

    user = IdentityUser(
        email=email,
        full_name=full_name,
        auth_source=auth_source,
        is_demo=is_demo,
        is_active=True,
    )
    session.add(user)
    session.flush()
    return user


def get_role(session: Session, *, role_key: str) -> AuthRole:
    role = session.scalar(select(AuthRole).where(AuthRole.role_key == role_key))
    if role is None:
        raise ValueError(f"Role '{role_key}' was not found.")
    return role


def ensure_workspace_membership(
    session: Session,
    *,
    user_id: str,
    role_id: str,
    tenant_id: str,
    workspace_id: str,
    project_id: str | None,
    environment_id: str | None,
    membership_source: AuthSource,
    permission_overrides: list[str] | None = None,
) -> WorkspaceMembership:
    existing_membership = session.scalar(
        select(WorkspaceMembership).where(
            WorkspaceMembership.user_id == user_id,
            WorkspaceMembership.workspace_id == workspace_id,
            WorkspaceMembership.project_id == project_id,
            WorkspaceMembership.environment_id == environment_id,
        )
    )
    if existing_membership is not None:
        existing_membership.role_id = role_id
        existing_membership.membership_source = membership_source
        existing_membership.permission_overrides = permission_overrides or []
        existing_membership.is_active = True
        session.flush()
        return existing_membership

    membership = WorkspaceMembership(
        user_id=user_id,
        role_id=role_id,
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        membership_source=membership_source,
        permission_overrides=permission_overrides or [],
        is_active=True,
    )
    session.add(membership)
    session.flush()
    return membership


def create_session(
    session: Session,
    *,
    user_id: str | None = None,
    membership_id: str | None = None,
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
        user_id=user_id,
        membership_id=membership_id,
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

"""Dependency helpers for FastAPI routes."""

from __future__ import annotations

import hmac
from collections.abc import Generator
from dataclasses import dataclass

from fastapi import Depends, HTTPException, Request, status
from services.auth.models import ApiKey, ApiKeyKind, AuthRole, AuthSession, WorkspaceMembership
from services.auth.service import validate_api_key, verify_session_token
from services.portal.service import list_portal_contexts
from services.telemetry.rate_limit import get_rate_limiter
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_session_factory

SESSION_TOKEN_HEADER = "X-Session-Token"
API_KEY_HEADER = "X-Aegis-Key"
SETUP_TOKEN_HEADER = "X-Aegis-Setup-Token"


@dataclass(slots=True)
class SessionAccessContext:
    auth_session: AuthSession
    membership: WorkspaceMembership | None
    role: AuthRole | None
    permissions: set[str]


def get_db() -> Generator[Session, None, None]:
    session_factory = get_session_factory()
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


def get_correlation_id(request: Request) -> str:
    return getattr(request.state, "correlation_id", "corr_unknown")


def require_setup_access(request: Request) -> None:
    settings = get_settings()
    if settings.environment in {"development", "test"} and not settings.setup_mode:
        return
    if not settings.setup_mode:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Setup endpoints are disabled for this environment.",
        )

    expected_token = settings.setup_token
    if not expected_token:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Setup mode is enabled but no setup token is configured.",
        )

    provided_token = request.headers.get(SETUP_TOKEN_HEADER)
    if not provided_token or not hmac.compare_digest(provided_token, expected_token):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Missing or invalid {SETUP_TOKEN_HEADER} header.",
        )


def require_auth_session(
    request: Request,
    db: Session = Depends(get_db),
) -> AuthSession:
    raw_token = request.headers.get(SESSION_TOKEN_HEADER)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Missing {SESSION_TOKEN_HEADER} header.",
        )

    auth_session = verify_session_token(
        db,
        raw_token=raw_token,
        signing_secret=get_settings().api_secret,
    )
    if auth_session is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token.",
        )

    return auth_session


def get_session_access_context(
    auth_session: AuthSession = Depends(require_auth_session),
    db: Session = Depends(get_db),
) -> SessionAccessContext:
    membership = (
        db.scalar(
            select(WorkspaceMembership).where(
                WorkspaceMembership.id == auth_session.membership_id,
                WorkspaceMembership.is_active.is_(True),
            )
        )
        if auth_session.membership_id
        else None
    )
    role = (
        db.scalar(select(AuthRole).where(AuthRole.id == membership.role_id))
        if membership and membership.role_id
        else None
    )
    permissions = set(auth_session.scopes)
    if role is not None:
        permissions.update(role.permission_keys)
    if membership is not None:
        permissions.update(membership.permission_overrides)
    return SessionAccessContext(
        auth_session=auth_session,
        membership=membership,
        role=role,
        permissions=permissions,
    )


def require_permission(permission_key: str):
    def dependency(
        access_context: SessionAccessContext = Depends(get_session_access_context),
    ) -> SessionAccessContext:
        permissions = access_context.permissions
        if permission_key in permissions or "admin:*" in permissions:
            return access_context
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Missing required permission: {permission_key}.",
        )

    return dependency


def assert_context_access(
    db: Session,
    auth_session: AuthSession,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
) -> None:
    if auth_session.user_id:
        allowed_contexts = list_portal_contexts(db, auth_session)
        for context in allowed_contexts:
            if (
                context.tenant_id == tenant_id
                and context.workspace_id == workspace_id
                and context.project_id == project_id
                and context.environment_id == environment_id
            ):
                return
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Requested context is outside the authenticated membership scope.",
        )

    if (
        auth_session.tenant_id != tenant_id
        or auth_session.workspace_id != workspace_id
        or auth_session.project_id != project_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Requested context does not match the authenticated session scope.",
        )
    if auth_session.environment_id is not None and auth_session.environment_id != environment_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Requested environment does not match the authenticated session scope.",
        )


def require_api_key(expected_kind: ApiKeyKind):
    def dependency(
        request: Request,
        db: Session = Depends(get_db),
    ) -> ApiKey:
        raw_key = request.headers.get(API_KEY_HEADER)
        if not raw_key:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail=f"Missing {API_KEY_HEADER} header.",
            )

        api_key = validate_api_key(
            db,
            raw_key=raw_key,
            expected_kind=expected_kind,
            signing_secret=get_settings().api_secret,
        )
        if api_key is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid API key or wrong key kind for this endpoint.",
            )

        limit = (
            get_settings().publishable_rate_limit_per_minute
            if expected_kind is ApiKeyKind.PUBLISHABLE
            else get_settings().secret_rate_limit_per_minute
        )
        allowed, retry_after = get_rate_limiter(get_settings().redis_url).hit(
            f"{api_key.id}:{expected_kind.value}",
            limit=limit,
        )
        if not allowed:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded.",
                headers={"Retry-After": str(retry_after)},
            )

        return api_key

    return dependency

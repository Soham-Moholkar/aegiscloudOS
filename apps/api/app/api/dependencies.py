"""Dependency helpers for FastAPI routes.

This module centralizes common FastAPI dependencies used across API
routers: database session provision, session/auth checks, API key
validation, permission checks and context assertions.

All functions in this module are designed to raise appropriate FastAPI
HTTPException errors when the dependency cannot be satisfied (missing
headers, invalid credentials, insufficient scope, etc.).
"""

from __future__ import annotations

import hmac
from collections.abc import Generator
from dataclasses import dataclass

from fastapi import Depends, HTTPException, Request, status
from services.auth.models import ApiKey, ApiKeyKind, AuthRole, AuthSession, WorkspaceMembership
from services.auth.service import has_scope, validate_api_key, verify_session_token
from services.portal.service import list_portal_contexts
from services.telemetry.rate_limit import get_rate_limiter
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_session_factory

# Header names used by the API surface for session tokens, API keys and setup.
SESSION_TOKEN_HEADER = "X-Session-Token"
API_KEY_HEADER = "X-Aegis-Key"
SETUP_TOKEN_HEADER = "X-Aegis-Setup-Token"


@dataclass(slots=True)
class SessionAccessContext:
    """Aggregated data produced after resolving an auth session.

    Fields:
    - `auth_session`: the resolved AuthSession record
    - `membership`: optional WorkspaceMembership if the session is scoped to a membership
    - `role`: optional AuthRole associated with the membership
    - `permissions`: a union of session, role and membership permission keys
    """
    auth_session: AuthSession
    membership: WorkspaceMembership | None
    role: AuthRole | None
    permissions: set[str]


def get_db() -> Generator[Session, None, None]:
    """Provide a SQLAlchemy `Session` for route handlers as a dependency.

    Uses the configured session factory, yields a live session and ensures
    it is closed after the request lifecycle completes.
    """
    session_factory = get_session_factory()
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


def get_correlation_id(request: Request) -> str:
    """Extract the correlation id from the request state set by middleware.

    Returns a sentinel string when none is present to avoid returning None
    from dependencies.
    """
    return getattr(request.state, "correlation_id", "corr_unknown")


def require_setup_access(request: Request) -> None:
    """Dependency that gates endpoints intended for setup.

    Behaviour:
    - If running in production-like environments, setup endpoints are
      forbidden unless `setup_mode` is enabled and a `setup_token` is
      configured.
    - When `setup_mode` is enabled but no token is configured, returns
      503 to indicate misconfiguration.
    """
    settings = get_settings()
    # In development/test we allow access unless setup_mode is explicitly enabled.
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
    """Extract and validate an auth session token from the request headers.

    Raises 401 when the header is missing or when token verification fails.
    """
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
    """Build a `SessionAccessContext` containing resolved membership,
    role and the aggregated permission set for the active session.

    This is the canonical place to determine what the session is allowed
    to do within the requested tenant/workspace/project/environment.
    """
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
    """Factory returning a FastAPI dependency that enforces `permission_key`.

    The returned dependency raises 403 when the active session lacks the
    requested permission (or the global `admin:*` permission).
    """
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
    """Assert that the given session has access to the requested context.

    Behaviour differs for user-based sessions (membership) vs machine/API
    sessions. For user sessions, portal contexts are enumerated and matched.
    For non-user sessions the session's tenant/workspace/project/environment
    identifiers must match exactly.
    """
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

    # Non-user sessions must match the exact identifiers carried by the session.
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


def assert_api_key_context_access(
    api_key: ApiKey,
    *,
    tenant_id: str | None = None,
    workspace_id: str | None = None,
    project_id: str,
    environment_id: str | None = None,
    required_scope: str | None = None,
) -> None:
    """Validate that an API key is allowed to operate in the requested
    tenant/workspace/project/environment and optionally has a required scope.
    Raises HTTP 403 when any check fails.
    """
    if required_scope and not has_scope(api_key.scopes or [], required_scope):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Missing required API key scope: {required_scope}.",
        )

    if tenant_id is not None and api_key.tenant_id != tenant_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="API key tenant scope does not match the requested context.",
        )
    if workspace_id is not None and api_key.workspace_id != workspace_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="API key workspace scope does not match the requested context.",
        )
    if api_key.project_id != project_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="API key project scope does not match the requested context.",
        )
    if (
        environment_id is not None
        and api_key.environment_id is not None
        and api_key.environment_id != environment_id
    ):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="API key environment scope does not match the requested context.",
        )


def require_api_key(expected_kind: ApiKeyKind):
    """Factory that returns a dependency verifying an incoming API key header.

    The returned dependency will:
    - Check presence of the header
    - Validate and decode the key
    - Enforce key kind (publishable vs secret)
    - Apply a simple rate-limit using the configured rate limiter
    """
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

        # Apply a per-key kind rate limit using the configured Redis-based limiter.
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

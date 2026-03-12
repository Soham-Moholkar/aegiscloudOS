"""Dependency helpers for FastAPI routes."""

from __future__ import annotations

from collections.abc import Generator

from fastapi import Depends, HTTPException, Request, status
from services.auth.models import ApiKey, ApiKeyKind, AuthSession
from services.auth.service import validate_api_key, verify_session_token
from services.telemetry.rate_limit import InMemoryRateLimiter
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.session import get_session_factory

SESSION_TOKEN_HEADER = "X-Session-Token"
API_KEY_HEADER = "X-Aegis-Key"
_rate_limiter = InMemoryRateLimiter()


def get_db() -> Generator[Session, None, None]:
    session_factory = get_session_factory()
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


def get_correlation_id(request: Request) -> str:
    return getattr(request.state, "correlation_id", "corr_unknown")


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
        allowed, retry_after = _rate_limiter.hit(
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

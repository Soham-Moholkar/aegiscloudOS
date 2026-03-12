"""Authenticated portal login and session helpers."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from services.audit.service import record_audit_event
from services.auth.models import AuthSession, IdentityUser, WorkspaceMembership
from services.auth.service import create_session
from services.demo.service import authenticate_demo_account, ensure_demo_seed_data
from services.portal.service import build_portal_context_payload
from services.utils import slugify
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import (
    SessionAccessContext,
    get_correlation_id,
    get_db,
    require_auth_session,
    require_permission,
)
from app.api.schemas import PortalAuthLoginRequest, PortalAuthResponse, PortalContextResponse
from app.core.config import get_settings

router = APIRouter(prefix="/portal-auth", tags=["portal-auth"])


@router.post("/login", response_model=PortalAuthResponse, status_code=status.HTTP_201_CREATED)
def portal_login(
    payload: PortalAuthLoginRequest,
    request: Request,
    db: Session = Depends(get_db),
    correlation_id: str = Depends(get_correlation_id),
) -> PortalAuthResponse:
    if not get_settings().resolved_demo_mode:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Demo account login is disabled for this environment.",
        )
    account = authenticate_demo_account(str(payload.email), payload.password)
    if account is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid portal credentials.",
        )

    contexts = ensure_demo_seed_data(db)
    default_slug = payload.project_slug or account.default_project_slug
    current_context = next(
        (context for context in contexts if context.project_slug == default_slug),
        contexts[0],
    )
    user = db.scalar(select(IdentityUser).where(IdentityUser.email == account.email))
    membership = None
    if user is not None:
        membership = db.scalar(
            select(WorkspaceMembership).where(
                WorkspaceMembership.user_id == user.id,
                WorkspaceMembership.workspace_id == current_context.workspace_id,
                WorkspaceMembership.project_id == current_context.project_id,
                WorkspaceMembership.environment_id == current_context.environment_id,
            )
        )
    issued = create_session(
        db,
        user_id=user.id if user is not None else None,
        membership_id=membership.id if membership is not None else None,
        tenant_id=current_context.tenant_id,
        workspace_id=current_context.workspace_id,
        project_id=current_context.project_id,
        environment_id=current_context.environment_id,
        subject_id=slugify(account.email),
        subject_email=account.email,
        scopes=list(account.scopes),
        signing_secret=get_settings().api_secret,
        ttl_minutes=get_settings().session_ttl_minutes,
    )
    record_audit_event(
        db,
        actor_type="user",
        actor_id=account.email,
        action="portal.login",
        target_type="auth_session",
        target_id=issued.model.id,
        correlation_id=correlation_id,
        tenant_id=current_context.tenant_id,
        workspace_id=current_context.workspace_id,
        project_id=current_context.project_id,
        environment_id=current_context.environment_id,
        ip_address=request.client.host if request.client else None,
        summary="Portal login session issued.",
        payload={"project_slug": current_context.project_slug},
    )
    db.commit()

    context_payload = build_portal_context_payload(
        db,
        issued.model,
        project_id=current_context.project_id,
        environment_id=current_context.environment_id,
    )
    return PortalAuthResponse(
        session_id=issued.model.id,
        session_token=issued.raw_token,
        user=context_payload["user"],
        current_context=context_payload["current_context"],
        contexts=context_payload["contexts"],
    )


@router.get("/me", response_model=PortalContextResponse)
def portal_me(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    _access: SessionAccessContext = Depends(require_permission("portal:read")),
) -> PortalContextResponse:
    payload = build_portal_context_payload(
        db,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
    )
    return PortalContextResponse(**payload)


@router.post("/logout")
def portal_logout(
    request: Request,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> dict[str, bool]:
    auth_session.is_active = False
    record_audit_event(
        db,
        actor_type="user",
        actor_id=auth_session.subject_email or auth_session.subject_id,
        action="portal.logout",
        target_type="auth_session",
        target_id=auth_session.id,
        correlation_id=correlation_id,
        tenant_id=auth_session.tenant_id,
        workspace_id=auth_session.workspace_id,
        project_id=auth_session.project_id,
        environment_id=auth_session.environment_id,
        ip_address=request.client.host if request.client else None,
        summary="Portal session deactivated.",
    )
    db.commit()
    return {"success": True}

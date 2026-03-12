"""Auth and API key endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from services.audit.service import record_audit_event
from services.auth.models import ApiKeyKind, AuthSession
from services.auth.service import create_session, issue_api_key
from services.projects.models import Project, ProjectEnvironment
from services.tenants.models import Tenant
from services.workspaces.models import Workspace
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import (
    SessionAccessContext,
    assert_context_access,
    get_correlation_id,
    get_db,
    require_auth_session,
    require_permission,
    require_setup_access,
)
from app.api.schemas import (
    ApiKeyResponse,
    CreateApiKeyRequest,
    CreateSessionRequest,
    SessionResponse,
)
from app.core.config import get_settings

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/sessions", response_model=SessionResponse, status_code=status.HTTP_201_CREATED)
def create_auth_session(
    payload: CreateSessionRequest,
    request: Request,
    _setup: None = Depends(require_setup_access),
    db: Session = Depends(get_db),
    correlation_id: str = Depends(get_correlation_id),
) -> SessionResponse:
    tenant = db.scalar(select(Tenant).where(Tenant.id == payload.tenant_id))
    workspace = db.scalar(select(Workspace).where(Workspace.id == payload.workspace_id))
    project = db.scalar(select(Project).where(Project.id == payload.project_id))

    if tenant is None or workspace is None or project is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Project scope was not found."
        )

    if payload.environment_id is not None:
        environment = db.scalar(
            select(ProjectEnvironment).where(ProjectEnvironment.id == payload.environment_id)
        )
        if environment is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Environment scope was not found.",
            )

    issued_session = create_session(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        subject_id=payload.subject_id,
        subject_email=str(payload.subject_email) if payload.subject_email else None,
        scopes=payload.scopes,
        signing_secret=get_settings().api_secret,
        ttl_minutes=get_settings().session_ttl_minutes,
    )
    record_audit_event(
        db,
        actor_type="user",
        actor_id=payload.subject_id,
        action="auth.session.created",
        target_type="auth_session",
        target_id=issued_session.model.id,
        severity="info",
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        ip_address=request.client.host if request.client else None,
        summary="Issued a control-plane session token.",
        payload={"scopes": payload.scopes},
    )
    db.commit()

    return SessionResponse(
        session_id=issued_session.model.id,
        session_token=issued_session.raw_token,
        expires_at=issued_session.model.expires_at.isoformat(),
        subject_id=issued_session.model.subject_id,
        scopes=issued_session.model.scopes,
    )


@router.post("/api-keys", response_model=ApiKeyResponse, status_code=status.HTTP_201_CREATED)
def create_project_api_key(
    payload: CreateApiKeyRequest,
    request: Request,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    access_context: SessionAccessContext = Depends(require_permission("admin:keys")),
    correlation_id: str = Depends(get_correlation_id),
) -> ApiKeyResponse:
    assert_context_access(
        db,
        access_context.auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )

    project = db.scalar(select(Project).where(Project.id == payload.project_id))
    if project is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project was not found.")

    if payload.environment_id is not None:
        environment = db.scalar(
            select(ProjectEnvironment).where(ProjectEnvironment.id == payload.environment_id)
        )
        if environment is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Environment was not found.",
            )

    issued_key = issue_api_key(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        key_kind=payload.key_kind,
        label=payload.label,
        created_by_subject=auth_session.subject_id,
        scopes=payload.scopes,
        signing_secret=get_settings().api_secret,
    )
    record_audit_event(
        db,
        actor_type="user",
        actor_id=auth_session.subject_id,
        action="auth.api_key.created",
        target_type="api_key",
        target_id=issued_key.model.id,
        severity="info",
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        ip_address=request.client.host if request.client else None,
        summary="Created a project API key.",
        payload={
            "key_kind": payload.key_kind.value,
            "label": payload.label,
            "scopes": payload.scopes
            or (
                ["ingest:web"]
                if payload.key_kind is ApiKeyKind.PUBLISHABLE
                else ["ingest:server", "metrics:write"]
            ),
        },
    )
    db.commit()

    return ApiKeyResponse(
        api_key_id=issued_key.model.id,
        key_kind=issued_key.model.key_kind,
        key_prefix=issued_key.model.key_prefix,
        raw_key=issued_key.raw_key,
        scopes=issued_key.model.scopes,
        project_id=issued_key.model.project_id,
        environment_id=issued_key.model.environment_id,
    )

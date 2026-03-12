"""Foundation bootstrap endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from services.audit.service import record_audit_event
from services.projects.service import bootstrap_project_stack
from sqlalchemy.orm import Session

from app.api.dependencies import get_correlation_id, get_db, require_setup_access
from app.api.schemas import BootstrapFoundationRequest, FoundationBootstrapResponse

router = APIRouter(prefix="/foundation", tags=["foundation"])


@router.post(
    "/bootstrap", response_model=FoundationBootstrapResponse, status_code=status.HTTP_201_CREATED
)
def bootstrap_foundation(
    payload: BootstrapFoundationRequest,
    request: Request,
    _setup: None = Depends(require_setup_access),
    db: Session = Depends(get_db),
    correlation_id: str = Depends(get_correlation_id),
) -> FoundationBootstrapResponse:
    try:
        result = bootstrap_project_stack(
            db,
            tenant_name=payload.tenant_name,
            workspace_name=payload.workspace_name,
            project_name=payload.project_name,
            environment_name=payload.environment_name,
            ownership_mode=payload.ownership_mode,
            provider=payload.provider,
            region=payload.region,
            tenant_slug=payload.tenant_slug,
            workspace_slug=payload.workspace_slug,
            project_slug=payload.project_slug,
            environment_slug=payload.environment_slug,
            project_description=payload.project_description,
            is_production=payload.is_production,
        )
        record_audit_event(
            db,
            actor_type="system",
            actor_id="bootstrap",
            action="foundation.bootstrap",
            target_type="project_environment",
            target_id=result.environment_id,
            correlation_id=correlation_id,
            tenant_id=result.tenant_id,
            workspace_id=result.workspace_id,
            project_id=result.project_id,
            environment_id=result.environment_id,
            ip_address=request.client.host if request.client else None,
            summary="Bootstrapped tenant, workspace, project, and environment foundation.",
            payload={
                "tenant_slug": result.tenant_slug,
                "workspace_slug": result.workspace_slug,
                "project_slug": result.project_slug,
                "environment_slug": result.environment_slug,
            },
        )
        db.commit()
    except ValueError as error:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(error)) from error

    return FoundationBootstrapResponse(
        tenant_id=result.tenant_id,
        tenant_slug=result.tenant_slug,
        workspace_id=result.workspace_id,
        workspace_slug=result.workspace_slug,
        project_id=result.project_id,
        project_slug=result.project_slug,
        environment_id=result.environment_id,
        environment_slug=result.environment_slug,
        ownership_mode=payload.ownership_mode,
    )

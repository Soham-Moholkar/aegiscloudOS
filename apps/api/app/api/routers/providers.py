"""Provider capability endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status
from services.audit.service import record_audit_event
from services.auth.models import ApiKey, ApiKeyKind, AuthSession
from services.providers.service import list_provider_capabilities, register_provider_capability
from sqlalchemy.orm import Session

from app.api.dependencies import (
    assert_api_key_context_access,
    assert_context_access,
    get_correlation_id,
    get_db,
    require_api_key,
    require_auth_session,
)
from app.api.schemas import CreateProviderCapabilityRequest, ProviderCapabilityResponse

router = APIRouter(prefix="/providers", tags=["providers"])


@router.post(
    "/capabilities",
    response_model=ProviderCapabilityResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_provider_capability_endpoint(
    payload: CreateProviderCapabilityRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> ProviderCapabilityResponse:
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    capability = register_provider_capability(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        provider_name=payload.provider_name,
        domain_name=payload.domain_name,
        capability_key=payload.capability_key,
        capability_type=payload.capability_type,
        maturity=payload.maturity,
        requires_approval=payload.requires_approval,
        supports_dry_run=payload.supports_dry_run,
        connector_key=payload.connector_key,
        description=payload.description,
        capability_metadata=payload.capability_metadata,
    )
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="providers.capability.created",
        target_type="provider_capability",
        target_id=capability.id,
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        summary=f"Registered provider capability {payload.capability_key}.",
        payload={"provider_name": payload.provider_name, "domain_name": payload.domain_name},
    )
    db.commit()
    return ProviderCapabilityResponse(
        capability_id=capability.id,
        provider_name=capability.provider_name,
        domain_name=capability.domain_name,
        capability_key=capability.capability_key,
        capability_type=capability.capability_type,
        maturity=capability.maturity,
        requires_approval=capability.requires_approval,
        supports_dry_run=capability.supports_dry_run,
        connector_key=capability.connector_key,
        description=capability.description,
        capability_metadata=capability.capability_metadata,
    )


@router.get("/capabilities", response_model=list[ProviderCapabilityResponse])
def get_provider_capabilities(
    project_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
) -> list[ProviderCapabilityResponse]:
    assert_api_key_context_access(
        api_key,
        project_id=project_id,
        required_scope="orchestration:read",
    )
    capabilities = list_provider_capabilities(db, project_id=project_id)
    return [
        ProviderCapabilityResponse(
            capability_id=capability.id,
            provider_name=capability.provider_name,
            domain_name=capability.domain_name,
            capability_key=capability.capability_key,
            capability_type=capability.capability_type,
            maturity=capability.maturity,
            requires_approval=capability.requires_approval,
            supports_dry_run=capability.supports_dry_run,
            connector_key=capability.connector_key,
            description=capability.description,
            capability_metadata=capability.capability_metadata,
        )
        for capability in capabilities
    ]

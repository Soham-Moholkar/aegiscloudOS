"""MCP registration endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status
from services.audit.service import record_audit_event
from services.auth.models import ApiKey, ApiKeyKind, AuthSession
from services.mcp.service import list_mcp_servers, register_mcp_server
from sqlalchemy.orm import Session

from app.api.dependencies import (
    assert_api_key_context_access,
    assert_context_access,
    get_correlation_id,
    get_db,
    require_api_key,
    require_auth_session,
)
from app.api.schemas import CreateMCPServerRequest, MCPServerResponse

router = APIRouter(prefix="/mcp", tags=["mcp"])


@router.post("/servers", response_model=MCPServerResponse, status_code=status.HTTP_201_CREATED)
def create_mcp_server_endpoint(
    payload: CreateMCPServerRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> MCPServerResponse:
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    server = register_mcp_server(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        name=payload.name,
        transport=payload.transport,
        endpoint_url=payload.endpoint_url,
        auth_scheme=payload.auth_scheme,
        connector_ref=payload.connector_ref,
        status=payload.status,
        capabilities=payload.capabilities,
        scopes=payload.scopes,
        registration_metadata=payload.registration_metadata,
    )
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="mcp.server.created",
        target_type="mcp_server",
        target_id=server.id,
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        summary=f"Registered MCP server {payload.name}.",
        payload={"transport": payload.transport, "endpoint_url": payload.endpoint_url},
    )
    db.commit()
    return MCPServerResponse(
        mcp_server_id=server.id,
        name=server.name,
        transport=server.transport,
        endpoint_url=server.endpoint_url,
        auth_scheme=server.auth_scheme,
        connector_ref=server.connector_ref,
        status=server.status,
        capabilities=server.capabilities,
        scopes=server.scopes,
        registration_metadata=server.registration_metadata,
    )


@router.get("/servers", response_model=list[MCPServerResponse])
def get_mcp_servers(
    project_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
) -> list[MCPServerResponse]:
    assert_api_key_context_access(
        api_key,
        project_id=project_id,
        required_scope="orchestration:read",
    )
    servers = list_mcp_servers(db, project_id=project_id)
    return [
        MCPServerResponse(
            mcp_server_id=server.id,
            name=server.name,
            transport=server.transport,
            endpoint_url=server.endpoint_url,
            auth_scheme=server.auth_scheme,
            connector_ref=server.connector_ref,
            status=server.status,
            capabilities=server.capabilities,
            scopes=server.scopes,
            registration_metadata=server.registration_metadata,
        )
        for server in servers
    ]

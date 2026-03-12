"""MCP registration services."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from services.mcp.models import MCPServerRegistration, MCPServerStatus


def register_mcp_server(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    name: str,
    transport: str,
    endpoint_url: str,
    auth_scheme: str,
    connector_ref: str | None,
    status: MCPServerStatus,
    capabilities: list[str],
    scopes: list[str],
    registration_metadata: dict[str, object] | None = None,
) -> MCPServerRegistration:
    server = MCPServerRegistration(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        name=name,
        transport=transport,
        endpoint_url=endpoint_url,
        auth_scheme=auth_scheme,
        connector_ref=connector_ref,
        status=status,
        capabilities=capabilities,
        scopes=scopes,
        registration_metadata=registration_metadata or {},
    )
    session.add(server)
    session.flush()
    return server


def list_mcp_servers(session: Session, *, project_id: str) -> list[MCPServerRegistration]:
    query = (
        select(MCPServerRegistration)
        .where(MCPServerRegistration.project_id == project_id)
        .order_by(MCPServerRegistration.name.asc())
    )
    return list(session.scalars(query))

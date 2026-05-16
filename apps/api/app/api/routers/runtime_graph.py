"""Runtime graph endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from services.audit.service import record_audit_event
from services.auth.models import ApiKey, ApiKeyKind, AuthSession
from services.runtime_graph.models import RuntimeGraphNode
from services.runtime_graph.service import (
    create_runtime_graph_edge,
    create_runtime_graph_node,
    get_runtime_graph_snapshot,
)
from sqlalchemy.orm import Session

from app.api.dependencies import (
    assert_api_key_context_access,
    assert_context_access,
    get_correlation_id,
    get_db,
    require_api_key,
    require_auth_session,
)
from app.api.schemas import (
    CreateRuntimeGraphEdgeRequest,
    CreateRuntimeGraphNodeRequest,
    RuntimeGraphEdgeResponse,
    RuntimeGraphNodeResponse,
    RuntimeGraphSnapshotResponse,
)

router = APIRouter(prefix="/runtime-graph", tags=["runtime-graph"])


def _node_response(node: RuntimeGraphNode) -> RuntimeGraphNodeResponse:
    return RuntimeGraphNodeResponse(
        runtime_node_id=node.id,
        node_key=node.node_key,
        node_type=node.node_type,
        display_name=node.display_name,
        provider=node.provider,
        domain=node.domain,
        is_entrypoint=node.is_entrypoint,
        health_status=node.health_status,
        attributes=node.attributes,
    )


@router.post("/nodes", response_model=RuntimeGraphNodeResponse, status_code=status.HTTP_201_CREATED)
def create_runtime_graph_node_endpoint(
    payload: CreateRuntimeGraphNodeRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> RuntimeGraphNodeResponse:
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    node = create_runtime_graph_node(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        node_key=payload.node_key,
        node_type=payload.node_type,
        display_name=payload.display_name,
        provider=payload.provider,
        domain=payload.domain,
        is_entrypoint=payload.is_entrypoint,
        health_status=payload.health_status,
        attributes=payload.attributes,
    )
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="runtime_graph.node.created",
        target_type="runtime_node",
        target_id=node.id,
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        summary=f"Registered runtime graph node {payload.node_key}.",
        payload={"node_type": payload.node_type.value},
    )
    db.commit()
    return _node_response(node)


@router.post("/edges", response_model=RuntimeGraphEdgeResponse, status_code=status.HTTP_201_CREATED)
def create_runtime_graph_edge_endpoint(
    payload: CreateRuntimeGraphEdgeRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> RuntimeGraphEdgeResponse:
    assert_context_access(
        db,
        auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    source_node = db.get(RuntimeGraphNode, payload.source_node_id)
    target_node = db.get(RuntimeGraphNode, payload.target_node_id)
    if source_node is None or target_node is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Source or target runtime graph node was not found.",
        )
    if source_node.project_id != payload.project_id or target_node.project_id != payload.project_id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Runtime graph edges must connect nodes inside the same project.",
        )

    edge = create_runtime_graph_edge(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        source_node_id=payload.source_node_id,
        target_node_id=payload.target_node_id,
        relationship=payload.relationship,
        attributes=payload.attributes,
    )
    record_audit_event(
        db,
        actor_type="subject",
        actor_id=auth_session.subject_id,
        action="runtime_graph.edge.created",
        target_type="runtime_edge",
        target_id=edge.id,
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        summary=f"Registered runtime graph edge {payload.relationship}.",
        payload={"relationship": payload.relationship},
    )
    db.commit()
    return RuntimeGraphEdgeResponse(
        runtime_edge_id=edge.id,
        source_node_id=edge.source_node_id,
        target_node_id=edge.target_node_id,
        relationship=edge.relationship,
        attributes=edge.attributes,
    )


@router.get("", response_model=RuntimeGraphSnapshotResponse)
def get_runtime_graph(
    project_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
) -> RuntimeGraphSnapshotResponse:
    assert_api_key_context_access(
        api_key,
        project_id=project_id,
        required_scope="orchestration:read",
    )
    snapshot = get_runtime_graph_snapshot(db, project_id=project_id)
    return RuntimeGraphSnapshotResponse(
        project_id=snapshot.project_id,
        nodes=[_node_response(node) for node in snapshot.nodes],
        edges=[
            RuntimeGraphEdgeResponse(
                runtime_edge_id=edge.id,
                source_node_id=edge.source_node_id,
                target_node_id=edge.target_node_id,
                relationship=edge.relationship,
                attributes=edge.attributes,
            )
            for edge in snapshot.edges
        ],
    )

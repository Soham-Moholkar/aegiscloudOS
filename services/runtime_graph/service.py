"""Runtime graph services."""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from services.runtime_graph.models import (
    RuntimeGraphEdge,
    RuntimeGraphHealth,
    RuntimeGraphNode,
    RuntimeGraphNodeType,
)


@dataclass(slots=True)
class RuntimeGraphSnapshot:
    project_id: str
    nodes: list[RuntimeGraphNode]
    edges: list[RuntimeGraphEdge]


def create_runtime_graph_node(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    node_key: str,
    node_type: RuntimeGraphNodeType,
    display_name: str,
    provider: str | None = None,
    domain: str | None = None,
    is_entrypoint: bool = False,
    health_status: RuntimeGraphHealth = RuntimeGraphHealth.UNKNOWN,
    attributes: dict[str, object] | None = None,
) -> RuntimeGraphNode:
    node = RuntimeGraphNode(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        node_key=node_key,
        node_type=node_type,
        display_name=display_name,
        provider=provider,
        domain=domain,
        is_entrypoint=is_entrypoint,
        health_status=health_status,
        attributes=attributes or {},
    )
    session.add(node)
    session.flush()
    return node


def create_runtime_graph_edge(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    source_node_id: str,
    target_node_id: str,
    relationship: str,
    attributes: dict[str, object] | None = None,
) -> RuntimeGraphEdge:
    edge = RuntimeGraphEdge(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        source_node_id=source_node_id,
        target_node_id=target_node_id,
        relationship=relationship,
        attributes=attributes or {},
    )
    session.add(edge)
    session.flush()
    return edge


def get_runtime_graph_snapshot(session: Session, *, project_id: str) -> RuntimeGraphSnapshot:
    nodes = list(
        session.scalars(
            select(RuntimeGraphNode)
            .where(RuntimeGraphNode.project_id == project_id)
            .order_by(RuntimeGraphNode.display_name.asc())
        )
    )
    edges = list(
        session.scalars(
            select(RuntimeGraphEdge)
            .where(RuntimeGraphEdge.project_id == project_id)
            .order_by(RuntimeGraphEdge.relationship.asc())
        )
    )
    return RuntimeGraphSnapshot(project_id=project_id, nodes=nodes, edges=edges)

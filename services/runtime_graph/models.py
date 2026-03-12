"""Runtime graph models."""

from __future__ import annotations

from enum import StrEnum

from sqlalchemy import JSON, Boolean, Enum, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from services.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class RuntimeGraphNodeType(StrEnum):
    SERVICE = "service"
    QUEUE = "queue"
    DATASTORE = "datastore"
    MODEL = "model"
    DEPLOYMENT = "deployment"
    MCP_SERVER = "mcp_server"
    PROVIDER_CAPABILITY = "provider_capability"


class RuntimeGraphHealth(StrEnum):
    HEALTHY = "healthy"
    DEGRADED = "degraded"
    UNKNOWN = "unknown"


class RuntimeGraphNode(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "runtime_graph_nodes"
    __table_args__ = (
        UniqueConstraint("project_id", "node_key", name="uq_runtime_graph_nodes_key"),
    )

    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), index=True)
    workspace_id: Mapped[str] = mapped_column(
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        index=True,
    )
    project_id: Mapped[str] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
    )
    environment_id: Mapped[str | None] = mapped_column(
        ForeignKey("project_environments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    node_key: Mapped[str] = mapped_column(String(120), index=True)
    node_type: Mapped[RuntimeGraphNodeType] = mapped_column(
        Enum(RuntimeGraphNodeType, native_enum=False),
        index=True,
    )
    display_name: Mapped[str] = mapped_column(String(160))
    provider: Mapped[str | None] = mapped_column(String(120), nullable=True)
    domain: Mapped[str | None] = mapped_column(String(120), nullable=True)
    is_entrypoint: Mapped[bool] = mapped_column(Boolean, default=False)
    health_status: Mapped[RuntimeGraphHealth] = mapped_column(
        Enum(RuntimeGraphHealth, native_enum=False),
        default=RuntimeGraphHealth.UNKNOWN,
        index=True,
    )
    attributes: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class RuntimeGraphEdge(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "runtime_graph_edges"
    __table_args__ = (
        UniqueConstraint(
            "source_node_id",
            "target_node_id",
            "relationship",
            name="uq_runtime_graph_edges_relationship",
        ),
    )

    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), index=True)
    workspace_id: Mapped[str] = mapped_column(
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        index=True,
    )
    project_id: Mapped[str] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"),
        index=True,
    )
    environment_id: Mapped[str | None] = mapped_column(
        ForeignKey("project_environments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    source_node_id: Mapped[str] = mapped_column(
        ForeignKey("runtime_graph_nodes.id", ondelete="CASCADE"),
        index=True,
    )
    target_node_id: Mapped[str] = mapped_column(
        ForeignKey("runtime_graph_nodes.id", ondelete="CASCADE"),
        index=True,
    )
    relationship: Mapped[str] = mapped_column(String(120))
    attributes: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)

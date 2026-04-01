"""Observability console persistence models."""

from __future__ import annotations

from services.database import Base, TimestampMixin, UUIDPrimaryKeyMixin
from sqlalchemy import JSON, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column


class ObserveDashboard(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "observe_dashboards"
    __table_args__ = (UniqueConstraint("project_id", "slug", name="uq_observe_dashboards_slug"),)

    tenant_id: Mapped[str] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"),
        index=True,
    )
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
    slug: Mapped[str] = mapped_column(String(160), index=True)
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    variables: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)
    saved_filters: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)
    layout_mode: Mapped[str] = mapped_column(String(32), default="grid")
    is_default: Mapped[bool] = mapped_column(default=False, index=True)
    created_by_subject: Mapped[str] = mapped_column(String(120))
    dashboard_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class ObserveDashboardWidget(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "observe_dashboard_widgets"
    __table_args__ = (
        UniqueConstraint(
            "dashboard_id",
            "position",
            name="uq_observe_dashboard_widgets_position",
        ),
    )

    dashboard_id: Mapped[str] = mapped_column(
        ForeignKey("observe_dashboards.id", ondelete="CASCADE"),
        index=True,
    )
    tenant_id: Mapped[str] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"),
        index=True,
    )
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
    position: Mapped[int] = mapped_column(Integer, default=0, index=True)
    widget_type: Mapped[str] = mapped_column(String(48), index=True)
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_app: Mapped[str | None] = mapped_column(String(64), nullable=True)
    source_ref: Mapped[str | None] = mapped_column(String(160), nullable=True)
    visualization: Mapped[str] = mapped_column(String(48), default="timeseries")
    grid_x: Mapped[int] = mapped_column(Integer, default=0)
    grid_y: Mapped[int] = mapped_column(Integer, default=0)
    grid_w: Mapped[int] = mapped_column(Integer, default=4)
    grid_h: Mapped[int] = mapped_column(Integer, default=3)
    query_state: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)
    config: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class ObserveNotebook(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "observe_notebooks"
    __table_args__ = (UniqueConstraint("project_id", "slug", name="uq_observe_notebooks_slug"),)

    tenant_id: Mapped[str] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"),
        index=True,
    )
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
    slug: Mapped[str] = mapped_column(String(160), index=True)
    title: Mapped[str] = mapped_column(String(160))
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    sections: Mapped[list[dict[str, object]]] = mapped_column(JSON, default=list)
    created_by_subject: Mapped[str] = mapped_column(String(120))
    notebook_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class ObserveGraphSnapshot(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "observe_graph_snapshots"
    __table_args__ = (
        UniqueConstraint(
            "project_id",
            "snapshot_key",
            name="uq_observe_graph_snapshots_project_snapshot",
        ),
    )

    tenant_id: Mapped[str] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"),
        index=True,
    )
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
    snapshot_key: Mapped[str] = mapped_column(String(120), index=True)
    name: Mapped[str] = mapped_column(String(160))
    graph_mode: Mapped[str] = mapped_column(String(32), index=True)
    summary: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)
    snapshot_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class ObserveGraphNode(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "observe_graph_nodes"
    __table_args__ = (
        UniqueConstraint(
            "snapshot_id",
            "node_key",
            name="uq_observe_graph_nodes_snapshot_node",
        ),
    )

    snapshot_id: Mapped[str] = mapped_column(
        ForeignKey("observe_graph_snapshots.id", ondelete="CASCADE"),
        index=True,
    )
    tenant_id: Mapped[str] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"),
        index=True,
    )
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
    node_key: Mapped[str] = mapped_column(String(160), index=True)
    label: Mapped[str] = mapped_column(String(160))
    node_type: Mapped[str] = mapped_column(String(48), index=True)
    group_key: Mapped[str] = mapped_column(String(64), index=True)
    health_status: Mapped[str] = mapped_column(String(48), default="healthy", index=True)
    position_x: Mapped[float] = mapped_column(Float, default=0.0)
    position_y: Mapped[float] = mapped_column(Float, default=0.0)
    node_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class ObserveGraphEdge(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "observe_graph_edges"
    __table_args__ = (
        UniqueConstraint(
            "snapshot_id",
            "source_node_key",
            "target_node_key",
            "relationship",
            name="uq_observe_graph_edges_snapshot_path",
        ),
    )

    snapshot_id: Mapped[str] = mapped_column(
        ForeignKey("observe_graph_snapshots.id", ondelete="CASCADE"),
        index=True,
    )
    tenant_id: Mapped[str] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"),
        index=True,
    )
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
    source_node_key: Mapped[str] = mapped_column(String(160), index=True)
    target_node_key: Mapped[str] = mapped_column(String(160), index=True)
    relationship: Mapped[str] = mapped_column(String(64), index=True)
    direction: Mapped[str] = mapped_column(String(24), default="directed")
    health_status: Mapped[str] = mapped_column(String(48), default="healthy", index=True)
    weight: Mapped[float] = mapped_column(Float, default=1.0)
    edge_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class ObserveRegionStat(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "observe_region_stats"
    __table_args__ = (
        UniqueConstraint(
            "project_id",
            "mode",
            "region_code",
            name="uq_observe_region_stats_mode_region",
        ),
    )

    tenant_id: Mapped[str] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"),
        index=True,
    )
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
    mode: Mapped[str] = mapped_column(String(32), index=True)
    region_code: Mapped[str] = mapped_column(String(32), index=True)
    region_label: Mapped[str] = mapped_column(String(120))
    latitude: Mapped[float] = mapped_column(Float, default=0.0)
    longitude: Mapped[float] = mapped_column(Float, default=0.0)
    position_x: Mapped[float] = mapped_column(Float, default=0.0)
    position_y: Mapped[float] = mapped_column(Float, default=0.0)
    metrics: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class ObserveProcessLink(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "observe_process_links"
    __table_args__ = (
        UniqueConstraint(
            "project_id",
            "source_process",
            "target_process",
            name="uq_observe_process_links_path",
        ),
    )

    tenant_id: Mapped[str] = mapped_column(
        ForeignKey("tenants.id", ondelete="CASCADE"),
        index=True,
    )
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
    source_process: Mapped[str] = mapped_column(String(160), index=True)
    target_process: Mapped[str] = mapped_column(String(160), index=True)
    direction: Mapped[str] = mapped_column(String(24), default="bidirectional")
    connectivity: Mapped[str] = mapped_column(String(32), default="stable", index=True)
    transfer_kbps: Mapped[float] = mapped_column(Float, default=0.0)
    retransmits: Mapped[int] = mapped_column(Integer, default=0)
    latency_ms: Mapped[float] = mapped_column(Float, default=0.0)
    link_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)

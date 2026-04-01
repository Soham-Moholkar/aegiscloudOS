"""add observability graph snapshots, region stats, and process links"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20260331_08"
down_revision = "20260331_07"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "observe_graph_snapshots",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("snapshot_key", sa.String(length=120), nullable=False),
        sa.Column("name", sa.String(length=160), nullable=False),
        sa.Column("graph_mode", sa.String(length=32), nullable=False),
        sa.Column("summary", sa.JSON(), nullable=False),
        sa.Column("snapshot_metadata", sa.JSON(), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["environment_id"], ["project_environments.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenants.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["workspace_id"], ["workspaces.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "snapshot_key", name="uq_observe_graph_snapshots_project_snapshot"),
    )
    op.create_index(op.f("ix_observe_graph_snapshots_environment_id"), "observe_graph_snapshots", ["environment_id"])
    op.create_index(op.f("ix_observe_graph_snapshots_graph_mode"), "observe_graph_snapshots", ["graph_mode"])
    op.create_index(op.f("ix_observe_graph_snapshots_project_id"), "observe_graph_snapshots", ["project_id"])
    op.create_index(op.f("ix_observe_graph_snapshots_snapshot_key"), "observe_graph_snapshots", ["snapshot_key"])
    op.create_index(op.f("ix_observe_graph_snapshots_tenant_id"), "observe_graph_snapshots", ["tenant_id"])
    op.create_index(op.f("ix_observe_graph_snapshots_workspace_id"), "observe_graph_snapshots", ["workspace_id"])

    op.create_table(
        "observe_graph_nodes",
        sa.Column("snapshot_id", sa.String(length=36), nullable=False),
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("node_key", sa.String(length=160), nullable=False),
        sa.Column("label", sa.String(length=160), nullable=False),
        sa.Column("node_type", sa.String(length=48), nullable=False),
        sa.Column("group_key", sa.String(length=64), nullable=False),
        sa.Column("health_status", sa.String(length=48), nullable=False),
        sa.Column("position_x", sa.Float(), nullable=False),
        sa.Column("position_y", sa.Float(), nullable=False),
        sa.Column("node_metadata", sa.JSON(), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["snapshot_id"], ["observe_graph_snapshots.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["environment_id"], ["project_environments.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenants.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["workspace_id"], ["workspaces.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("snapshot_id", "node_key", name="uq_observe_graph_nodes_snapshot_node"),
    )
    op.create_index(op.f("ix_observe_graph_nodes_environment_id"), "observe_graph_nodes", ["environment_id"])
    op.create_index(op.f("ix_observe_graph_nodes_group_key"), "observe_graph_nodes", ["group_key"])
    op.create_index(op.f("ix_observe_graph_nodes_health_status"), "observe_graph_nodes", ["health_status"])
    op.create_index(op.f("ix_observe_graph_nodes_node_key"), "observe_graph_nodes", ["node_key"])
    op.create_index(op.f("ix_observe_graph_nodes_node_type"), "observe_graph_nodes", ["node_type"])
    op.create_index(op.f("ix_observe_graph_nodes_project_id"), "observe_graph_nodes", ["project_id"])
    op.create_index(op.f("ix_observe_graph_nodes_snapshot_id"), "observe_graph_nodes", ["snapshot_id"])
    op.create_index(op.f("ix_observe_graph_nodes_tenant_id"), "observe_graph_nodes", ["tenant_id"])
    op.create_index(op.f("ix_observe_graph_nodes_workspace_id"), "observe_graph_nodes", ["workspace_id"])

    op.create_table(
        "observe_graph_edges",
        sa.Column("snapshot_id", sa.String(length=36), nullable=False),
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("source_node_key", sa.String(length=160), nullable=False),
        sa.Column("target_node_key", sa.String(length=160), nullable=False),
        sa.Column("relationship", sa.String(length=64), nullable=False),
        sa.Column("direction", sa.String(length=24), nullable=False),
        sa.Column("health_status", sa.String(length=48), nullable=False),
        sa.Column("weight", sa.Float(), nullable=False),
        sa.Column("edge_metadata", sa.JSON(), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["snapshot_id"], ["observe_graph_snapshots.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["environment_id"], ["project_environments.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenants.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["workspace_id"], ["workspaces.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("snapshot_id", "source_node_key", "target_node_key", "relationship", name="uq_observe_graph_edges_snapshot_path"),
    )
    op.create_index(op.f("ix_observe_graph_edges_environment_id"), "observe_graph_edges", ["environment_id"])
    op.create_index(op.f("ix_observe_graph_edges_health_status"), "observe_graph_edges", ["health_status"])
    op.create_index(op.f("ix_observe_graph_edges_project_id"), "observe_graph_edges", ["project_id"])
    op.create_index(op.f("ix_observe_graph_edges_relationship"), "observe_graph_edges", ["relationship"])
    op.create_index(op.f("ix_observe_graph_edges_snapshot_id"), "observe_graph_edges", ["snapshot_id"])
    op.create_index(op.f("ix_observe_graph_edges_source_node_key"), "observe_graph_edges", ["source_node_key"])
    op.create_index(op.f("ix_observe_graph_edges_target_node_key"), "observe_graph_edges", ["target_node_key"])
    op.create_index(op.f("ix_observe_graph_edges_tenant_id"), "observe_graph_edges", ["tenant_id"])
    op.create_index(op.f("ix_observe_graph_edges_workspace_id"), "observe_graph_edges", ["workspace_id"])

    op.create_table(
        "observe_region_stats",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("mode", sa.String(length=32), nullable=False),
        sa.Column("region_code", sa.String(length=32), nullable=False),
        sa.Column("region_label", sa.String(length=120), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("position_x", sa.Float(), nullable=False),
        sa.Column("position_y", sa.Float(), nullable=False),
        sa.Column("metrics", sa.JSON(), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["environment_id"], ["project_environments.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenants.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["workspace_id"], ["workspaces.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "mode", "region_code", name="uq_observe_region_stats_mode_region"),
    )
    op.create_index(op.f("ix_observe_region_stats_environment_id"), "observe_region_stats", ["environment_id"])
    op.create_index(op.f("ix_observe_region_stats_mode"), "observe_region_stats", ["mode"])
    op.create_index(op.f("ix_observe_region_stats_project_id"), "observe_region_stats", ["project_id"])
    op.create_index(op.f("ix_observe_region_stats_region_code"), "observe_region_stats", ["region_code"])
    op.create_index(op.f("ix_observe_region_stats_tenant_id"), "observe_region_stats", ["tenant_id"])
    op.create_index(op.f("ix_observe_region_stats_workspace_id"), "observe_region_stats", ["workspace_id"])

    op.create_table(
        "observe_process_links",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("source_process", sa.String(length=160), nullable=False),
        sa.Column("target_process", sa.String(length=160), nullable=False),
        sa.Column("direction", sa.String(length=24), nullable=False),
        sa.Column("connectivity", sa.String(length=32), nullable=False),
        sa.Column("transfer_kbps", sa.Float(), nullable=False),
        sa.Column("retransmits", sa.Integer(), nullable=False),
        sa.Column("latency_ms", sa.Float(), nullable=False),
        sa.Column("link_metadata", sa.JSON(), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["environment_id"], ["project_environments.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["project_id"], ["projects.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["tenant_id"], ["tenants.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["workspace_id"], ["workspaces.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "source_process", "target_process", name="uq_observe_process_links_path"),
    )
    op.create_index(op.f("ix_observe_process_links_connectivity"), "observe_process_links", ["connectivity"])
    op.create_index(op.f("ix_observe_process_links_environment_id"), "observe_process_links", ["environment_id"])
    op.create_index(op.f("ix_observe_process_links_project_id"), "observe_process_links", ["project_id"])
    op.create_index(op.f("ix_observe_process_links_source_process"), "observe_process_links", ["source_process"])
    op.create_index(op.f("ix_observe_process_links_target_process"), "observe_process_links", ["target_process"])
    op.create_index(op.f("ix_observe_process_links_tenant_id"), "observe_process_links", ["tenant_id"])
    op.create_index(op.f("ix_observe_process_links_workspace_id"), "observe_process_links", ["workspace_id"])


def downgrade() -> None:
    op.drop_index(op.f("ix_observe_process_links_workspace_id"), table_name="observe_process_links")
    op.drop_index(op.f("ix_observe_process_links_tenant_id"), table_name="observe_process_links")
    op.drop_index(op.f("ix_observe_process_links_target_process"), table_name="observe_process_links")
    op.drop_index(op.f("ix_observe_process_links_source_process"), table_name="observe_process_links")
    op.drop_index(op.f("ix_observe_process_links_project_id"), table_name="observe_process_links")
    op.drop_index(op.f("ix_observe_process_links_environment_id"), table_name="observe_process_links")
    op.drop_index(op.f("ix_observe_process_links_connectivity"), table_name="observe_process_links")
    op.drop_table("observe_process_links")

    op.drop_index(op.f("ix_observe_region_stats_workspace_id"), table_name="observe_region_stats")
    op.drop_index(op.f("ix_observe_region_stats_tenant_id"), table_name="observe_region_stats")
    op.drop_index(op.f("ix_observe_region_stats_region_code"), table_name="observe_region_stats")
    op.drop_index(op.f("ix_observe_region_stats_project_id"), table_name="observe_region_stats")
    op.drop_index(op.f("ix_observe_region_stats_mode"), table_name="observe_region_stats")
    op.drop_index(op.f("ix_observe_region_stats_environment_id"), table_name="observe_region_stats")
    op.drop_table("observe_region_stats")

    op.drop_index(op.f("ix_observe_graph_edges_workspace_id"), table_name="observe_graph_edges")
    op.drop_index(op.f("ix_observe_graph_edges_tenant_id"), table_name="observe_graph_edges")
    op.drop_index(op.f("ix_observe_graph_edges_target_node_key"), table_name="observe_graph_edges")
    op.drop_index(op.f("ix_observe_graph_edges_source_node_key"), table_name="observe_graph_edges")
    op.drop_index(op.f("ix_observe_graph_edges_snapshot_id"), table_name="observe_graph_edges")
    op.drop_index(op.f("ix_observe_graph_edges_relationship"), table_name="observe_graph_edges")
    op.drop_index(op.f("ix_observe_graph_edges_project_id"), table_name="observe_graph_edges")
    op.drop_index(op.f("ix_observe_graph_edges_health_status"), table_name="observe_graph_edges")
    op.drop_index(op.f("ix_observe_graph_edges_environment_id"), table_name="observe_graph_edges")
    op.drop_table("observe_graph_edges")

    op.drop_index(op.f("ix_observe_graph_nodes_workspace_id"), table_name="observe_graph_nodes")
    op.drop_index(op.f("ix_observe_graph_nodes_tenant_id"), table_name="observe_graph_nodes")
    op.drop_index(op.f("ix_observe_graph_nodes_snapshot_id"), table_name="observe_graph_nodes")
    op.drop_index(op.f("ix_observe_graph_nodes_project_id"), table_name="observe_graph_nodes")
    op.drop_index(op.f("ix_observe_graph_nodes_node_type"), table_name="observe_graph_nodes")
    op.drop_index(op.f("ix_observe_graph_nodes_node_key"), table_name="observe_graph_nodes")
    op.drop_index(op.f("ix_observe_graph_nodes_health_status"), table_name="observe_graph_nodes")
    op.drop_index(op.f("ix_observe_graph_nodes_group_key"), table_name="observe_graph_nodes")
    op.drop_index(op.f("ix_observe_graph_nodes_environment_id"), table_name="observe_graph_nodes")
    op.drop_table("observe_graph_nodes")

    op.drop_index(op.f("ix_observe_graph_snapshots_workspace_id"), table_name="observe_graph_snapshots")
    op.drop_index(op.f("ix_observe_graph_snapshots_tenant_id"), table_name="observe_graph_snapshots")
    op.drop_index(op.f("ix_observe_graph_snapshots_snapshot_key"), table_name="observe_graph_snapshots")
    op.drop_index(op.f("ix_observe_graph_snapshots_project_id"), table_name="observe_graph_snapshots")
    op.drop_index(op.f("ix_observe_graph_snapshots_graph_mode"), table_name="observe_graph_snapshots")
    op.drop_index(op.f("ix_observe_graph_snapshots_environment_id"), table_name="observe_graph_snapshots")
    op.drop_table("observe_graph_snapshots")

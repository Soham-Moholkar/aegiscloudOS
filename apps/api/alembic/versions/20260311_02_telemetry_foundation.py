"""Add telemetry event table.

This migration introduces a lightweight telemetry_events table intended to
store ingestion points for telemetry from various sources (web, server,
custom). It includes indexing tailored for common query patterns (by
project, time window, and source) while keeping a compact JSON properties
object for event payloads.
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20260311_02"
down_revision = "20260311_01"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Enum for the source of the telemetry event. Stored as text enum.
    telemetry_source = sa.Enum(
        "WEB",
        "SERVER",
        "CUSTOM",
        name="telemetrysource",
        native_enum=False,
    )

    # telemetry_events: stores raw telemetry event entries with indexing for
    # efficient queries by project, time, source, and correlation/request ids.
    op.create_table(
        "telemetry_events",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("api_key_id", sa.String(length=36), nullable=True),
        sa.Column("source", telemetry_source, nullable=False),
        sa.Column("event_name", sa.String(length=120), nullable=False),
        sa.Column("occurred_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "received_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column("correlation_id", sa.String(length=120), nullable=True),
        sa.Column("request_id", sa.String(length=120), nullable=True),
        sa.Column("session_id", sa.String(length=120), nullable=True),
        sa.Column("properties", sa.JSON(), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.func.now(),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(
            ["api_key_id"],
            ["api_keys.id"],
            name=op.f("fk_telemetry_events_api_key_id_api_keys"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["environment_id"],
            ["project_environments.id"],
            name=op.f("fk_telemetry_events_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_telemetry_events_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_telemetry_events_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_telemetry_events_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_telemetry_events")),
    )
    # Indexes chosen for common query patterns: by api_key, correlation id,
    # environment, event name, occurred time, project, arrival time, source,
    # tenant, and workspace.
    op.create_index(
        op.f("ix_telemetry_events_api_key_id"),
        "telemetry_events",
        ["api_key_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_telemetry_events_correlation_id"),
        "telemetry_events",
        ["correlation_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_telemetry_events_environment_id"),
        "telemetry_events",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_telemetry_events_event_name"),
        "telemetry_events",
        ["event_name"],
        unique=False,
    )
    op.create_index(
        op.f("ix_telemetry_events_occurred_at"),
        "telemetry_events",
        ["occurred_at"],
        unique=False,
    )
    op.create_index(
        op.f("ix_telemetry_events_project_id"),
        "telemetry_events",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_telemetry_events_received_at"),
        "telemetry_events",
        ["received_at"],
        unique=False,
    )
    op.create_index(
        op.f("ix_telemetry_events_source"),
        "telemetry_events",
        ["source"],
        unique=False,
    )
    op.create_index(
        op.f("ix_telemetry_events_tenant_id"),
        "telemetry_events",
        ["tenant_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_telemetry_events_workspace_id"),
        "telemetry_events",
        ["workspace_id"],
        unique=False,
    )


def downgrade() -> None:
    # Remove indexes and the telemetry table.
    op.drop_index(op.f("ix_telemetry_events_workspace_id"), table_name="telemetry_events")
    op.drop_index(op.f("ix_telemetry_events_tenant_id"), table_name="telemetry_events")
    op.drop_index(op.f("ix_telemetry_events_source"), table_name="telemetry_events")
    op.drop_index(op.f("ix_telemetry_events_received_at"), table_name="telemetry_events")
    op.drop_index(op.f("ix_telemetry_events_project_id"), table_name="telemetry_events")
    op.drop_index(op.f("ix_telemetry_events_occurred_at"), table_name="telemetry_events")
    op.drop_index(op.f("ix_telemetry_events_event_name"), table_name="telemetry_events")
    op.drop_index(op.f("ix_telemetry_events_environment_id"), table_name="telemetry_events")
    op.drop_index(op.f("ix_telemetry_events_correlation_id"), table_name="telemetry_events")
    op.drop_index(op.f("ix_telemetry_events_api_key_id"), table_name="telemetry_events")
    op.drop_table("telemetry_events")

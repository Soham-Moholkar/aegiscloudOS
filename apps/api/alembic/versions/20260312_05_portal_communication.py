"""add communication center tables"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20260312_05"
down_revision = "20260311_04"
branch_labels = None
depends_on = None


def upgrade() -> None:
    thread_type = sa.Enum(
        "SUPPORT",
        "INCIDENT",
        "APPROVAL",
        "CHANGE_REQUEST",
        "MAINTENANCE",
        "RELEASE",
        name="communicationthreadtype",
        native_enum=False,
    )
    thread_status = sa.Enum(
        "OPEN",
        "MONITORING",
        "RESOLVED",
        "SCHEDULED",
        name="communicationthreadstatus",
        native_enum=False,
    )
    author_role = sa.Enum(
        "CLIENT",
        "OPERATOR",
        "SYSTEM",
        name="communicationauthorrole",
        native_enum=False,
    )

    op.create_table(
        "communication_threads",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("thread_type", thread_type, nullable=False),
        sa.Column("status", thread_status, nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("summary", sa.String(length=255), nullable=True),
        sa.Column("unread_count", sa.Integer(), nullable=False),
        sa.Column("related_entity_type", sa.String(length=64), nullable=True),
        sa.Column("related_entity_id", sa.String(length=120), nullable=True),
        sa.Column("participants", sa.JSON(), nullable=False),
        sa.Column("tags", sa.JSON(), nullable=False),
        sa.Column("thread_metadata", sa.JSON(), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.ForeignKeyConstraint(
            ["environment_id"],
            ["project_environments.id"],
            name=op.f("fk_communication_threads_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_communication_threads_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_communication_threads_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_communication_threads_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_communication_threads")),
    )
    op.create_index(
        op.f("ix_communication_threads_environment_id"),
        "communication_threads",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_communication_threads_project_id"),
        "communication_threads",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_communication_threads_status"), "communication_threads", ["status"], unique=False
    )
    op.create_index(
        op.f("ix_communication_threads_tenant_id"),
        "communication_threads",
        ["tenant_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_communication_threads_thread_type"),
        "communication_threads",
        ["thread_type"],
        unique=False,
    )
    op.create_index(
        op.f("ix_communication_threads_workspace_id"),
        "communication_threads",
        ["workspace_id"],
        unique=False,
    )

    op.create_table(
        "communication_messages",
        sa.Column("thread_id", sa.String(length=36), nullable=False),
        sa.Column("actor_role", author_role, nullable=False),
        sa.Column("actor_name", sa.String(length=120), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("attachments", sa.JSON(), nullable=False),
        sa.Column("message_metadata", sa.JSON(), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.ForeignKeyConstraint(
            ["thread_id"],
            ["communication_threads.id"],
            name=op.f("fk_communication_messages_thread_id_communication_threads"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_communication_messages")),
    )
    op.create_index(
        op.f("ix_communication_messages_actor_role"),
        "communication_messages",
        ["actor_role"],
        unique=False,
    )
    op.create_index(
        op.f("ix_communication_messages_thread_id"),
        "communication_messages",
        ["thread_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_communication_messages_thread_id"), table_name="communication_messages")
    op.drop_index(op.f("ix_communication_messages_actor_role"), table_name="communication_messages")
    op.drop_table("communication_messages")

    op.drop_index(op.f("ix_communication_threads_workspace_id"), table_name="communication_threads")
    op.drop_index(op.f("ix_communication_threads_thread_type"), table_name="communication_threads")
    op.drop_index(op.f("ix_communication_threads_tenant_id"), table_name="communication_threads")
    op.drop_index(op.f("ix_communication_threads_status"), table_name="communication_threads")
    op.drop_index(op.f("ix_communication_threads_project_id"), table_name="communication_threads")
    op.drop_index(
        op.f("ix_communication_threads_environment_id"), table_name="communication_threads"
    )
    op.drop_table("communication_threads")

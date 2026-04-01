"""add observability dashboards, widgets, and notebooks"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20260331_07"
down_revision = "20260312_06"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "observe_dashboards",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("slug", sa.String(length=160), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("tags", sa.JSON(), nullable=False),
        sa.Column("variables", sa.JSON(), nullable=False),
        sa.Column("saved_filters", sa.JSON(), nullable=False),
        sa.Column("layout_mode", sa.String(length=32), nullable=False),
        sa.Column("is_default", sa.Boolean(), nullable=False),
        sa.Column("created_by_subject", sa.String(length=120), nullable=False),
        sa.Column("dashboard_metadata", sa.JSON(), nullable=False),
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
            ["environment_id"],
            ["project_environments.id"],
            name=op.f("fk_observe_dashboards_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_observe_dashboards_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_observe_dashboards_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_observe_dashboards_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_observe_dashboards")),
        sa.UniqueConstraint("project_id", "slug", name="uq_observe_dashboards_slug"),
    )
    op.create_index(
        op.f("ix_observe_dashboards_environment_id"), "observe_dashboards", ["environment_id"]
    )
    op.create_index(op.f("ix_observe_dashboards_is_default"), "observe_dashboards", ["is_default"])
    op.create_index(op.f("ix_observe_dashboards_project_id"), "observe_dashboards", ["project_id"])
    op.create_index(op.f("ix_observe_dashboards_slug"), "observe_dashboards", ["slug"])
    op.create_index(op.f("ix_observe_dashboards_tenant_id"), "observe_dashboards", ["tenant_id"])
    op.create_index(
        op.f("ix_observe_dashboards_workspace_id"), "observe_dashboards", ["workspace_id"]
    )

    op.create_table(
        "observe_dashboard_widgets",
        sa.Column("dashboard_id", sa.String(length=36), nullable=False),
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("widget_type", sa.String(length=48), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("source_app", sa.String(length=64), nullable=True),
        sa.Column("source_ref", sa.String(length=160), nullable=True),
        sa.Column("visualization", sa.String(length=48), nullable=False),
        sa.Column("grid_x", sa.Integer(), nullable=False),
        sa.Column("grid_y", sa.Integer(), nullable=False),
        sa.Column("grid_w", sa.Integer(), nullable=False),
        sa.Column("grid_h", sa.Integer(), nullable=False),
        sa.Column("query_state", sa.JSON(), nullable=False),
        sa.Column("config", sa.JSON(), nullable=False),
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
            ["dashboard_id"],
            ["observe_dashboards.id"],
            name=op.f("fk_observe_dashboard_widgets_dashboard_id_observe_dashboards"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["environment_id"],
            ["project_environments.id"],
            name=op.f("fk_observe_dashboard_widgets_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_observe_dashboard_widgets_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_observe_dashboard_widgets_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_observe_dashboard_widgets_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_observe_dashboard_widgets")),
        sa.UniqueConstraint(
            "dashboard_id",
            "position",
            name="uq_observe_dashboard_widgets_position",
        ),
    )
    op.create_index(
        op.f("ix_observe_dashboard_widgets_dashboard_id"),
        "observe_dashboard_widgets",
        ["dashboard_id"],
    )
    op.create_index(
        op.f("ix_observe_dashboard_widgets_environment_id"),
        "observe_dashboard_widgets",
        ["environment_id"],
    )
    op.create_index(
        op.f("ix_observe_dashboard_widgets_position"), "observe_dashboard_widgets", ["position"]
    )
    op.create_index(
        op.f("ix_observe_dashboard_widgets_project_id"), "observe_dashboard_widgets", ["project_id"]
    )
    op.create_index(
        op.f("ix_observe_dashboard_widgets_tenant_id"), "observe_dashboard_widgets", ["tenant_id"]
    )
    op.create_index(
        op.f("ix_observe_dashboard_widgets_widget_type"),
        "observe_dashboard_widgets",
        ["widget_type"],
    )
    op.create_index(
        op.f("ix_observe_dashboard_widgets_workspace_id"),
        "observe_dashboard_widgets",
        ["workspace_id"],
    )

    op.create_table(
        "observe_notebooks",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("slug", sa.String(length=160), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("summary", sa.Text(), nullable=True),
        sa.Column("tags", sa.JSON(), nullable=False),
        sa.Column("sections", sa.JSON(), nullable=False),
        sa.Column("created_by_subject", sa.String(length=120), nullable=False),
        sa.Column("notebook_metadata", sa.JSON(), nullable=False),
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
            ["environment_id"],
            ["project_environments.id"],
            name=op.f("fk_observe_notebooks_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_observe_notebooks_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_observe_notebooks_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_observe_notebooks_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_observe_notebooks")),
        sa.UniqueConstraint("project_id", "slug", name="uq_observe_notebooks_slug"),
    )
    op.create_index(
        op.f("ix_observe_notebooks_environment_id"), "observe_notebooks", ["environment_id"]
    )
    op.create_index(op.f("ix_observe_notebooks_project_id"), "observe_notebooks", ["project_id"])
    op.create_index(op.f("ix_observe_notebooks_slug"), "observe_notebooks", ["slug"])
    op.create_index(op.f("ix_observe_notebooks_tenant_id"), "observe_notebooks", ["tenant_id"])
    op.create_index(
        op.f("ix_observe_notebooks_workspace_id"), "observe_notebooks", ["workspace_id"]
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_observe_notebooks_workspace_id"), table_name="observe_notebooks")
    op.drop_index(op.f("ix_observe_notebooks_tenant_id"), table_name="observe_notebooks")
    op.drop_index(op.f("ix_observe_notebooks_slug"), table_name="observe_notebooks")
    op.drop_index(op.f("ix_observe_notebooks_project_id"), table_name="observe_notebooks")
    op.drop_index(op.f("ix_observe_notebooks_environment_id"), table_name="observe_notebooks")
    op.drop_table("observe_notebooks")

    op.drop_index(
        op.f("ix_observe_dashboard_widgets_workspace_id"), table_name="observe_dashboard_widgets"
    )
    op.drop_index(
        op.f("ix_observe_dashboard_widgets_widget_type"), table_name="observe_dashboard_widgets"
    )
    op.drop_index(
        op.f("ix_observe_dashboard_widgets_tenant_id"), table_name="observe_dashboard_widgets"
    )
    op.drop_index(
        op.f("ix_observe_dashboard_widgets_project_id"), table_name="observe_dashboard_widgets"
    )
    op.drop_index(
        op.f("ix_observe_dashboard_widgets_position"), table_name="observe_dashboard_widgets"
    )
    op.drop_index(
        op.f("ix_observe_dashboard_widgets_environment_id"), table_name="observe_dashboard_widgets"
    )
    op.drop_index(
        op.f("ix_observe_dashboard_widgets_dashboard_id"), table_name="observe_dashboard_widgets"
    )
    op.drop_table("observe_dashboard_widgets")

    op.drop_index(op.f("ix_observe_dashboards_workspace_id"), table_name="observe_dashboards")
    op.drop_index(op.f("ix_observe_dashboards_tenant_id"), table_name="observe_dashboards")
    op.drop_index(op.f("ix_observe_dashboards_slug"), table_name="observe_dashboards")
    op.drop_index(op.f("ix_observe_dashboards_project_id"), table_name="observe_dashboards")
    op.drop_index(op.f("ix_observe_dashboards_is_default"), table_name="observe_dashboards")
    op.drop_index(op.f("ix_observe_dashboards_environment_id"), table_name="observe_dashboards")
    op.drop_table("observe_dashboards")

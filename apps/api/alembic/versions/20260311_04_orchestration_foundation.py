"""add orchestration, runtime graph, provider, and mcp foundation tables"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20260311_04"
down_revision = "20260311_03"
branch_labels = None
depends_on = None


def upgrade() -> None:
    runtime_graph_node_type = sa.Enum(
        "SERVICE",
        "QUEUE",
        "DATASTORE",
        "MODEL",
        "DEPLOYMENT",
        "MCP_SERVER",
        "PROVIDER_CAPABILITY",
        name="runtimegraphnodetype",
        native_enum=False,
    )
    runtime_graph_health = sa.Enum(
        "HEALTHY",
        "DEGRADED",
        "UNKNOWN",
        name="runtimegraphhealth",
        native_enum=False,
    )
    capability_maturity = sa.Enum(
        "EXPERIMENTAL",
        "BETA",
        "GA",
        name="capabilitymaturity",
        native_enum=False,
    )
    mcp_server_status = sa.Enum(
        "ACTIVE",
        "INACTIVE",
        "ERROR",
        name="mcpserverstatus",
        native_enum=False,
    )
    risk_level = sa.Enum(
        "LOW",
        "MEDIUM",
        "HIGH",
        "CRITICAL",
        name="risklevel",
        native_enum=False,
    )
    approval_state = sa.Enum(
        "PENDING",
        "APPROVED",
        "REJECTED",
        "NOT_REQUIRED",
        name="approvalstate",
        native_enum=False,
    )
    action_execution_status = sa.Enum(
        "PENDING",
        "RUNNING",
        "SUCCEEDED",
        "FAILED",
        "CANCELLED",
        name="actionexecutionstatus",
        native_enum=False,
    )
    action_verification_status = sa.Enum(
        "PENDING",
        "PASSED",
        "FAILED",
        name="actionverificationstatus",
        native_enum=False,
    )

    op.create_table(
        "runtime_graph_nodes",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("node_key", sa.String(length=120), nullable=False),
        sa.Column("node_type", runtime_graph_node_type, nullable=False),
        sa.Column("display_name", sa.String(length=160), nullable=False),
        sa.Column("provider", sa.String(length=120), nullable=True),
        sa.Column("domain", sa.String(length=120), nullable=True),
        sa.Column("is_entrypoint", sa.Boolean(), nullable=False),
        sa.Column("health_status", runtime_graph_health, nullable=False),
        sa.Column("attributes", sa.JSON(), nullable=False),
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
            name=op.f("fk_runtime_graph_nodes_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_runtime_graph_nodes_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_runtime_graph_nodes_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_runtime_graph_nodes_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_runtime_graph_nodes")),
        sa.UniqueConstraint("project_id", "node_key", name="uq_runtime_graph_nodes_key"),
    )
    op.create_index(
        op.f("ix_runtime_graph_nodes_environment_id"),
        "runtime_graph_nodes",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_nodes_health_status"),
        "runtime_graph_nodes",
        ["health_status"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_nodes_node_key"),
        "runtime_graph_nodes",
        ["node_key"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_nodes_node_type"),
        "runtime_graph_nodes",
        ["node_type"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_nodes_project_id"),
        "runtime_graph_nodes",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_nodes_tenant_id"),
        "runtime_graph_nodes",
        ["tenant_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_nodes_workspace_id"),
        "runtime_graph_nodes",
        ["workspace_id"],
        unique=False,
    )

    op.create_table(
        "runtime_graph_edges",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("source_node_id", sa.String(length=36), nullable=False),
        sa.Column("target_node_id", sa.String(length=36), nullable=False),
        sa.Column("relationship", sa.String(length=120), nullable=False),
        sa.Column("attributes", sa.JSON(), nullable=False),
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
            name=op.f("fk_runtime_graph_edges_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_runtime_graph_edges_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["source_node_id"],
            ["runtime_graph_nodes.id"],
            name=op.f("fk_runtime_graph_edges_source_node_id_runtime_graph_nodes"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["target_node_id"],
            ["runtime_graph_nodes.id"],
            name=op.f("fk_runtime_graph_edges_target_node_id_runtime_graph_nodes"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_runtime_graph_edges_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_runtime_graph_edges_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_runtime_graph_edges")),
        sa.UniqueConstraint(
            "source_node_id",
            "target_node_id",
            "relationship",
            name="uq_runtime_graph_edges_relationship",
        ),
    )
    op.create_index(
        op.f("ix_runtime_graph_edges_environment_id"),
        "runtime_graph_edges",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_edges_project_id"),
        "runtime_graph_edges",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_edges_relationship"),
        "runtime_graph_edges",
        ["relationship"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_edges_source_node_id"),
        "runtime_graph_edges",
        ["source_node_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_edges_target_node_id"),
        "runtime_graph_edges",
        ["target_node_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_edges_tenant_id"),
        "runtime_graph_edges",
        ["tenant_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_runtime_graph_edges_workspace_id"),
        "runtime_graph_edges",
        ["workspace_id"],
        unique=False,
    )

    op.create_table(
        "provider_domain_capabilities",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("provider_name", sa.String(length=120), nullable=False),
        sa.Column("domain_name", sa.String(length=120), nullable=False),
        sa.Column("capability_key", sa.String(length=120), nullable=False),
        sa.Column("capability_type", sa.String(length=120), nullable=False),
        sa.Column("maturity", capability_maturity, nullable=False),
        sa.Column("requires_approval", sa.Boolean(), nullable=False),
        sa.Column("supports_dry_run", sa.Boolean(), nullable=False),
        sa.Column("connector_key", sa.String(length=120), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=True),
        sa.Column("capability_metadata", sa.JSON(), nullable=False),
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
            name=op.f("fk_provider_domain_capabilities_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_provider_domain_capabilities_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_provider_domain_capabilities_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_provider_domain_capabilities_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_provider_domain_capabilities")),
        sa.UniqueConstraint(
            "project_id",
            "provider_name",
            "domain_name",
            "capability_key",
            name="uq_provider_domain_capabilities_key",
        ),
    )
    op.create_index(
        op.f("ix_provider_domain_capabilities_capability_key"),
        "provider_domain_capabilities",
        ["capability_key"],
        unique=False,
    )
    op.create_index(
        op.f("ix_provider_domain_capabilities_domain_name"),
        "provider_domain_capabilities",
        ["domain_name"],
        unique=False,
    )
    op.create_index(
        op.f("ix_provider_domain_capabilities_environment_id"),
        "provider_domain_capabilities",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_provider_domain_capabilities_maturity"),
        "provider_domain_capabilities",
        ["maturity"],
        unique=False,
    )
    op.create_index(
        op.f("ix_provider_domain_capabilities_project_id"),
        "provider_domain_capabilities",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_provider_domain_capabilities_provider_name"),
        "provider_domain_capabilities",
        ["provider_name"],
        unique=False,
    )
    op.create_index(
        op.f("ix_provider_domain_capabilities_tenant_id"),
        "provider_domain_capabilities",
        ["tenant_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_provider_domain_capabilities_workspace_id"),
        "provider_domain_capabilities",
        ["workspace_id"],
        unique=False,
    )

    op.create_table(
        "mcp_server_registrations",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("transport", sa.String(length=64), nullable=False),
        sa.Column("endpoint_url", sa.String(length=255), nullable=False),
        sa.Column("auth_scheme", sa.String(length=64), nullable=False),
        sa.Column("connector_ref", sa.String(length=120), nullable=True),
        sa.Column("status", mcp_server_status, nullable=False),
        sa.Column("capabilities", sa.JSON(), nullable=False),
        sa.Column("scopes", sa.JSON(), nullable=False),
        sa.Column("registration_metadata", sa.JSON(), nullable=False),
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
            name=op.f("fk_mcp_server_registrations_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_mcp_server_registrations_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_mcp_server_registrations_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_mcp_server_registrations_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_mcp_server_registrations")),
        sa.UniqueConstraint("project_id", "name", name="uq_mcp_server_registrations_name"),
    )
    op.create_index(
        op.f("ix_mcp_server_registrations_environment_id"),
        "mcp_server_registrations",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_mcp_server_registrations_name"),
        "mcp_server_registrations",
        ["name"],
        unique=False,
    )
    op.create_index(
        op.f("ix_mcp_server_registrations_project_id"),
        "mcp_server_registrations",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_mcp_server_registrations_status"),
        "mcp_server_registrations",
        ["status"],
        unique=False,
    )
    op.create_index(
        op.f("ix_mcp_server_registrations_tenant_id"),
        "mcp_server_registrations",
        ["tenant_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_mcp_server_registrations_workspace_id"),
        "mcp_server_registrations",
        ["workspace_id"],
        unique=False,
    )

    op.create_table(
        "action_plans",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("runtime_node_id", sa.String(length=36), nullable=True),
        sa.Column("capability_id", sa.String(length=36), nullable=True),
        sa.Column("mcp_server_id", sa.String(length=36), nullable=True),
        sa.Column("action_type", sa.String(length=120), nullable=False),
        sa.Column("target_ref", sa.String(length=255), nullable=False),
        sa.Column("rationale", sa.String(length=400), nullable=False),
        sa.Column("desired_outcome", sa.String(length=400), nullable=True),
        sa.Column("risk_level", risk_level, nullable=False),
        sa.Column("approval_state", approval_state, nullable=False),
        sa.Column("provider_hint", sa.String(length=120), nullable=True),
        sa.Column("requested_by_subject", sa.String(length=120), nullable=False),
        sa.Column("plan_metadata", sa.JSON(), nullable=False),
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
            ["capability_id"],
            ["provider_domain_capabilities.id"],
            name=op.f("fk_action_plans_capability_id_provider_domain_capabilities"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["environment_id"],
            ["project_environments.id"],
            name=op.f("fk_action_plans_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["mcp_server_id"],
            ["mcp_server_registrations.id"],
            name=op.f("fk_action_plans_mcp_server_id_mcp_server_registrations"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_action_plans_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["runtime_node_id"],
            ["runtime_graph_nodes.id"],
            name=op.f("fk_action_plans_runtime_node_id_runtime_graph_nodes"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_action_plans_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_action_plans_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_action_plans")),
    )
    op.create_index(
        op.f("ix_action_plans_action_type"),
        "action_plans",
        ["action_type"],
        unique=False,
    )
    op.create_index(
        op.f("ix_action_plans_approval_state"),
        "action_plans",
        ["approval_state"],
        unique=False,
    )
    op.create_index(
        op.f("ix_action_plans_capability_id"),
        "action_plans",
        ["capability_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_action_plans_environment_id"),
        "action_plans",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_action_plans_mcp_server_id"),
        "action_plans",
        ["mcp_server_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_action_plans_project_id"),
        "action_plans",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_action_plans_risk_level"),
        "action_plans",
        ["risk_level"],
        unique=False,
    )
    op.create_index(
        op.f("ix_action_plans_runtime_node_id"),
        "action_plans",
        ["runtime_node_id"],
        unique=False,
    )
    op.create_index(op.f("ix_action_plans_tenant_id"), "action_plans", ["tenant_id"], unique=False)
    op.create_index(
        op.f("ix_action_plans_workspace_id"),
        "action_plans",
        ["workspace_id"],
        unique=False,
    )

    op.create_table(
        "action_executions",
        sa.Column("action_plan_id", sa.String(length=36), nullable=False),
        sa.Column("status", action_execution_status, nullable=False),
        sa.Column("executor_kind", sa.String(length=120), nullable=False),
        sa.Column("run_reference", sa.String(length=255), nullable=True),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("execution_metadata", sa.JSON(), nullable=False),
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
            ["action_plan_id"],
            ["action_plans.id"],
            name=op.f("fk_action_executions_action_plan_id_action_plans"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_action_executions")),
    )
    op.create_index(
        op.f("ix_action_executions_action_plan_id"),
        "action_executions",
        ["action_plan_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_action_executions_started_at"),
        "action_executions",
        ["started_at"],
        unique=False,
    )
    op.create_index(
        op.f("ix_action_executions_status"),
        "action_executions",
        ["status"],
        unique=False,
    )

    op.create_table(
        "action_verifications",
        sa.Column("action_execution_id", sa.String(length=36), nullable=False),
        sa.Column("verification_status", action_verification_status, nullable=False),
        sa.Column("verifier_type", sa.String(length=120), nullable=False),
        sa.Column("summary", sa.String(length=400), nullable=True),
        sa.Column("evidence", sa.JSON(), nullable=False),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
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
            ["action_execution_id"],
            ["action_executions.id"],
            name=op.f("fk_action_verifications_action_execution_id_action_executions"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_action_verifications")),
    )
    op.create_index(
        op.f("ix_action_verifications_action_execution_id"),
        "action_verifications",
        ["action_execution_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_action_verifications_verification_status"),
        "action_verifications",
        ["verification_status"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(
        op.f("ix_action_verifications_verification_status"),
        table_name="action_verifications",
    )
    op.drop_index(
        op.f("ix_action_verifications_action_execution_id"),
        table_name="action_verifications",
    )
    op.drop_table("action_verifications")

    op.drop_index(op.f("ix_action_executions_status"), table_name="action_executions")
    op.drop_index(op.f("ix_action_executions_started_at"), table_name="action_executions")
    op.drop_index(
        op.f("ix_action_executions_action_plan_id"),
        table_name="action_executions",
    )
    op.drop_table("action_executions")

    op.drop_index(op.f("ix_action_plans_workspace_id"), table_name="action_plans")
    op.drop_index(op.f("ix_action_plans_tenant_id"), table_name="action_plans")
    op.drop_index(op.f("ix_action_plans_runtime_node_id"), table_name="action_plans")
    op.drop_index(op.f("ix_action_plans_risk_level"), table_name="action_plans")
    op.drop_index(op.f("ix_action_plans_project_id"), table_name="action_plans")
    op.drop_index(op.f("ix_action_plans_mcp_server_id"), table_name="action_plans")
    op.drop_index(op.f("ix_action_plans_environment_id"), table_name="action_plans")
    op.drop_index(op.f("ix_action_plans_capability_id"), table_name="action_plans")
    op.drop_index(op.f("ix_action_plans_approval_state"), table_name="action_plans")
    op.drop_index(op.f("ix_action_plans_action_type"), table_name="action_plans")
    op.drop_table("action_plans")

    op.drop_index(
        op.f("ix_mcp_server_registrations_workspace_id"),
        table_name="mcp_server_registrations",
    )
    op.drop_index(
        op.f("ix_mcp_server_registrations_tenant_id"),
        table_name="mcp_server_registrations",
    )
    op.drop_index(
        op.f("ix_mcp_server_registrations_status"),
        table_name="mcp_server_registrations",
    )
    op.drop_index(
        op.f("ix_mcp_server_registrations_project_id"),
        table_name="mcp_server_registrations",
    )
    op.drop_index(op.f("ix_mcp_server_registrations_name"), table_name="mcp_server_registrations")
    op.drop_index(
        op.f("ix_mcp_server_registrations_environment_id"),
        table_name="mcp_server_registrations",
    )
    op.drop_table("mcp_server_registrations")

    op.drop_index(
        op.f("ix_provider_domain_capabilities_workspace_id"),
        table_name="provider_domain_capabilities",
    )
    op.drop_index(
        op.f("ix_provider_domain_capabilities_tenant_id"),
        table_name="provider_domain_capabilities",
    )
    op.drop_index(
        op.f("ix_provider_domain_capabilities_provider_name"),
        table_name="provider_domain_capabilities",
    )
    op.drop_index(
        op.f("ix_provider_domain_capabilities_project_id"),
        table_name="provider_domain_capabilities",
    )
    op.drop_index(
        op.f("ix_provider_domain_capabilities_maturity"),
        table_name="provider_domain_capabilities",
    )
    op.drop_index(
        op.f("ix_provider_domain_capabilities_environment_id"),
        table_name="provider_domain_capabilities",
    )
    op.drop_index(
        op.f("ix_provider_domain_capabilities_domain_name"),
        table_name="provider_domain_capabilities",
    )
    op.drop_index(
        op.f("ix_provider_domain_capabilities_capability_key"),
        table_name="provider_domain_capabilities",
    )
    op.drop_table("provider_domain_capabilities")

    op.drop_index(op.f("ix_runtime_graph_edges_workspace_id"), table_name="runtime_graph_edges")
    op.drop_index(op.f("ix_runtime_graph_edges_tenant_id"), table_name="runtime_graph_edges")
    op.drop_index(
        op.f("ix_runtime_graph_edges_target_node_id"),
        table_name="runtime_graph_edges",
    )
    op.drop_index(
        op.f("ix_runtime_graph_edges_source_node_id"),
        table_name="runtime_graph_edges",
    )
    op.drop_index(
        op.f("ix_runtime_graph_edges_relationship"),
        table_name="runtime_graph_edges",
    )
    op.drop_index(op.f("ix_runtime_graph_edges_project_id"), table_name="runtime_graph_edges")
    op.drop_index(
        op.f("ix_runtime_graph_edges_environment_id"),
        table_name="runtime_graph_edges",
    )
    op.drop_table("runtime_graph_edges")

    op.drop_index(op.f("ix_runtime_graph_nodes_workspace_id"), table_name="runtime_graph_nodes")
    op.drop_index(op.f("ix_runtime_graph_nodes_tenant_id"), table_name="runtime_graph_nodes")
    op.drop_index(op.f("ix_runtime_graph_nodes_project_id"), table_name="runtime_graph_nodes")
    op.drop_index(op.f("ix_runtime_graph_nodes_node_type"), table_name="runtime_graph_nodes")
    op.drop_index(op.f("ix_runtime_graph_nodes_node_key"), table_name="runtime_graph_nodes")
    op.drop_index(
        op.f("ix_runtime_graph_nodes_health_status"),
        table_name="runtime_graph_nodes",
    )
    op.drop_index(
        op.f("ix_runtime_graph_nodes_environment_id"),
        table_name="runtime_graph_nodes",
    )
    op.drop_table("runtime_graph_nodes")

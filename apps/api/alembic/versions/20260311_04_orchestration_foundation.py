"""add orchestration, runtime graph, provider, and mcp foundation tables"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20260311_04"
down_revision = "20260311_03"
branch_labels = None
depends_on = None


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    ]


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
        *_timestamps(),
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
    for column in [
        "environment_id",
        "health_status",
        "node_key",
        "node_type",
        "project_id",
        "tenant_id",
        "workspace_id",
    ]:
        op.create_index(op.f(f"ix_runtime_graph_nodes_{column}"), "runtime_graph_nodes", [column], unique=False)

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
        *_timestamps(),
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
    for column in [
        "environment_id",
        "project_id",
        "relationship",
        "source_node_id",
        "target_node_id",
        "tenant_id",
        "workspace_id",
    ]:
        op.create_index(op.f(f"ix_runtime_graph_edges_{column}"), "runtime_graph_edges", [column], unique=False)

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
        *_timestamps(),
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
    for column in [
        "capability_key",
        "domain_name",
        "environment_id",
        "maturity",
        "project_id",
        "provider_name",
        "tenant_id",
        "workspace_id",
    ]:
        op.create_index(
            op.f(f"ix_provider_domain_capabilities_{column}"),
            "provider_domain_capabilities",
            [column],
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
        *_timestamps(),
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
    for column in ["environment_id", "name", "project_id", "status", "tenant_id", "workspace_id"]:
        op.create_index(
            op.f(f"ix_mcp_server_registrations_{column}"),
            "mcp_server_registrations",
            [column],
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
        *_timestamps(),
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
    for column in [
        "action_type",
        "approval_state",
        "capability_id",
        "environment_id",
        "mcp_server_id",
        "project_id",
        "risk_level",
        "runtime_node_id",
        "tenant_id",
        "workspace_id",
    ]:
        op.create_index(op.f(f"ix_action_plans_{column}"), "action_plans", [column], unique=False)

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
        *_timestamps(),
        sa.ForeignKeyConstraint(
            ["action_plan_id"],
            ["action_plans.id"],
            name=op.f("fk_action_executions_action_plan_id_action_plans"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_action_executions")),
    )
    for column in ["action_plan_id", "started_at", "status"]:
        op.create_index(op.f(f"ix_action_executions_{column}"), "action_executions", [column], unique=False)

    op.create_table(
        "action_verifications",
        sa.Column("action_execution_id", sa.String(length=36), nullable=False),
        sa.Column("verification_status", action_verification_status, nullable=False),
        sa.Column("verifier_type", sa.String(length=120), nullable=False),
        sa.Column("summary", sa.String(length=400), nullable=True),
        sa.Column("evidence", sa.JSON(), nullable=False),
        sa.Column("verified_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("id", sa.String(length=36), nullable=False),
        *_timestamps(),
        sa.ForeignKeyConstraint(
            ["action_execution_id"],
            ["action_executions.id"],
            name=op.f("fk_action_verifications_action_execution_id_action_executions"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_action_verifications")),
    )
    for column in ["action_execution_id", "verification_status"]:
        op.create_index(
            op.f(f"ix_action_verifications_{column}"),
            "action_verifications",
            [column],
            unique=False,
        )


def downgrade() -> None:
    for column in ["verification_status", "action_execution_id"]:
        op.drop_index(op.f(f"ix_action_verifications_{column}"), table_name="action_verifications")
    op.drop_table("action_verifications")

    for column in ["status", "started_at", "action_plan_id"]:
        op.drop_index(op.f(f"ix_action_executions_{column}"), table_name="action_executions")
    op.drop_table("action_executions")

    for column in [
        "workspace_id",
        "tenant_id",
        "runtime_node_id",
        "risk_level",
        "project_id",
        "mcp_server_id",
        "environment_id",
        "capability_id",
        "approval_state",
        "action_type",
    ]:
        op.drop_index(op.f(f"ix_action_plans_{column}"), table_name="action_plans")
    op.drop_table("action_plans")

    for column in ["workspace_id", "tenant_id", "status", "project_id", "name", "environment_id"]:
        op.drop_index(op.f(f"ix_mcp_server_registrations_{column}"), table_name="mcp_server_registrations")
    op.drop_table("mcp_server_registrations")

    for column in [
        "workspace_id",
        "tenant_id",
        "provider_name",
        "project_id",
        "maturity",
        "environment_id",
        "domain_name",
        "capability_key",
    ]:
        op.drop_index(
            op.f(f"ix_provider_domain_capabilities_{column}"),
            table_name="provider_domain_capabilities",
        )
    op.drop_table("provider_domain_capabilities")

    for column in [
        "workspace_id",
        "tenant_id",
        "target_node_id",
        "source_node_id",
        "relationship",
        "project_id",
        "environment_id",
    ]:
        op.drop_index(op.f(f"ix_runtime_graph_edges_{column}"), table_name="runtime_graph_edges")
    op.drop_table("runtime_graph_edges")

    for column in [
        "workspace_id",
        "tenant_id",
        "project_id",
        "node_type",
        "node_key",
        "health_status",
        "environment_id",
    ]:
        op.drop_index(op.f(f"ix_runtime_graph_nodes_{column}"), table_name="runtime_graph_nodes")
    op.drop_table("runtime_graph_nodes")

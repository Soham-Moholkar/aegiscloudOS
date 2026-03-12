"""add identity users, roles, permissions, and workspace memberships"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20260312_06"
down_revision = "20260312_05"
branch_labels = None
depends_on = None


def upgrade() -> None:
    auth_source = sa.Enum("DEMO", "LOCAL", "SSO", name="authsource", native_enum=False)
    permission_scope = sa.Enum(
        "TENANT",
        "WORKSPACE",
        "PROJECT",
        "ENVIRONMENT",
        name="permissionscope",
        native_enum=False,
    )

    op.create_table(
        "identity_users",
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("full_name", sa.String(length=160), nullable=False),
        sa.Column("auth_source", auth_source, nullable=False),
        sa.Column("is_demo", sa.Boolean(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_identity_users")),
        sa.UniqueConstraint("email", name=op.f("uq_identity_users_email")),
    )
    op.create_index(op.f("ix_identity_users_auth_source"), "identity_users", ["auth_source"])
    op.create_index(op.f("ix_identity_users_email"), "identity_users", ["email"])

    op.create_table(
        "permission_definitions",
        sa.Column("permission_key", sa.String(length=120), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=True),
        sa.Column("scope", permission_scope, nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_permission_definitions")),
        sa.UniqueConstraint(
            "permission_key",
            name=op.f("uq_permission_definitions_permission_key"),
        ),
    )
    op.create_index(
        op.f("ix_permission_definitions_permission_key"),
        "permission_definitions",
        ["permission_key"],
    )
    op.create_index(op.f("ix_permission_definitions_scope"), "permission_definitions", ["scope"])

    op.create_table(
        "auth_roles",
        sa.Column("role_key", sa.String(length=120), nullable=False),
        sa.Column("title", sa.String(length=160), nullable=False),
        sa.Column("description", sa.String(length=255), nullable=True),
        sa.Column("permission_keys", sa.JSON(), nullable=False),
        sa.Column("is_system", sa.Boolean(), nullable=False),
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_auth_roles")),
        sa.UniqueConstraint("role_key", name=op.f("uq_auth_roles_role_key")),
    )
    op.create_index(op.f("ix_auth_roles_role_key"), "auth_roles", ["role_key"])

    op.create_table(
        "workspace_memberships",
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("role_id", sa.String(length=36), nullable=True),
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=True),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("membership_source", auth_source, nullable=False),
        sa.Column("permission_overrides", sa.JSON(), nullable=False),
        sa.Column("is_active", sa.Boolean(), nullable=False),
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
            name=op.f("fk_workspace_memberships_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_workspace_memberships_project_id_projects"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["role_id"],
            ["auth_roles.id"],
            name=op.f("fk_workspace_memberships_role_id_auth_roles"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_workspace_memberships_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["user_id"],
            ["identity_users.id"],
            name=op.f("fk_workspace_memberships_user_id_identity_users"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_workspace_memberships_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_workspace_memberships")),
    )
    op.create_index(
        op.f("ix_workspace_memberships_environment_id"),
        "workspace_memberships",
        ["environment_id"],
    )
    op.create_index(
        op.f("ix_workspace_memberships_project_id"),
        "workspace_memberships",
        ["project_id"],
    )
    op.create_index(op.f("ix_workspace_memberships_role_id"), "workspace_memberships", ["role_id"])
    op.create_index(
        op.f("ix_workspace_memberships_membership_source"),
        "workspace_memberships",
        ["membership_source"],
    )
    op.create_index(
        op.f("ix_workspace_memberships_tenant_id"),
        "workspace_memberships",
        ["tenant_id"],
    )
    op.create_index(op.f("ix_workspace_memberships_user_id"), "workspace_memberships", ["user_id"])
    op.create_index(
        op.f("ix_workspace_memberships_workspace_id"),
        "workspace_memberships",
        ["workspace_id"],
    )

    with op.batch_alter_table("auth_sessions") as batch_op:
        batch_op.add_column(sa.Column("user_id", sa.String(length=36), nullable=True))
        batch_op.add_column(sa.Column("membership_id", sa.String(length=36), nullable=True))
        batch_op.create_foreign_key(
            op.f("fk_auth_sessions_user_id_identity_users"),
            "identity_users",
            ["user_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_foreign_key(
            op.f("fk_auth_sessions_membership_id_workspace_memberships"),
            "workspace_memberships",
            ["membership_id"],
            ["id"],
            ondelete="SET NULL",
        )
        batch_op.create_index(op.f("ix_auth_sessions_user_id"), ["user_id"], unique=False)
        batch_op.create_index(
            op.f("ix_auth_sessions_membership_id"),
            ["membership_id"],
            unique=False,
        )


def downgrade() -> None:
    with op.batch_alter_table("auth_sessions") as batch_op:
        batch_op.drop_index(op.f("ix_auth_sessions_membership_id"))
        batch_op.drop_index(op.f("ix_auth_sessions_user_id"))
        batch_op.drop_constraint(
            op.f("fk_auth_sessions_membership_id_workspace_memberships"),
            type_="foreignkey",
        )
        batch_op.drop_constraint(
            op.f("fk_auth_sessions_user_id_identity_users"),
            type_="foreignkey",
        )
        batch_op.drop_column("membership_id")
        batch_op.drop_column("user_id")

    op.drop_index(op.f("ix_workspace_memberships_workspace_id"), table_name="workspace_memberships")
    op.drop_index(op.f("ix_workspace_memberships_user_id"), table_name="workspace_memberships")
    op.drop_index(op.f("ix_workspace_memberships_tenant_id"), table_name="workspace_memberships")
    op.drop_index(
        op.f("ix_workspace_memberships_membership_source"),
        table_name="workspace_memberships",
    )
    op.drop_index(op.f("ix_workspace_memberships_role_id"), table_name="workspace_memberships")
    op.drop_index(op.f("ix_workspace_memberships_project_id"), table_name="workspace_memberships")
    op.drop_index(
        op.f("ix_workspace_memberships_environment_id"),
        table_name="workspace_memberships",
    )
    op.drop_table("workspace_memberships")

    op.drop_index(op.f("ix_auth_roles_role_key"), table_name="auth_roles")
    op.drop_table("auth_roles")

    op.drop_index(op.f("ix_permission_definitions_scope"), table_name="permission_definitions")
    op.drop_index(
        op.f("ix_permission_definitions_permission_key"),
        table_name="permission_definitions",
    )
    op.drop_table("permission_definitions")

    op.drop_index(op.f("ix_identity_users_email"), table_name="identity_users")
    op.drop_index(op.f("ix_identity_users_auth_source"), table_name="identity_users")
    op.drop_table("identity_users")

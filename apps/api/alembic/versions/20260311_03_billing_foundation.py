
"""Add billing and savings foundation tables.

This migration introduces financial primitives used by the billing and
savings subsystems: cost records, savings baselines/records, invoices and
invoice line items. The migration defines textual enums for sources,
statuses, and line item types to keep the schema compact and stable.
"""

from __future__ import annotations

import sqlalchemy as sa

from alembic import op

revision = "20260311_03"
down_revision = "20260311_02"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Enumerations: ownership mode, cost source, invoice status, and invoice
    # line item types. Stored as textual enums (native_enum=False) so the
    # schema remains portable across DB backends.
    ownership_mode = sa.Enum("MODE_A", "MODE_B", name="ownershipmode", native_enum=False)
    cost_source = sa.Enum(
        "CLOUD_PROVIDER",
        "MODEL_PROVIDER",
        "INTERNAL_OPS",
        name="costsource",
        native_enum=False,
    )
    invoice_status = sa.Enum(
        "DRAFT",
        "ISSUED",
        "PAID",
        "VOID",
        name="invoicestatus",
        native_enum=False,
    )
    invoice_line_item_type = sa.Enum(
        "USAGE",
        "PLATFORM_FEE",
        "OPS_FEE",
        "COMMISSION",
        "SAVINGS_CREDIT",
        name="invoicelineitemtype",
        native_enum=False,
    )
    savings_baseline_kind = sa.Enum(
        "PROJECTED_WITHOUT_OPTIMIZATION",
        "HISTORICAL_AVERAGE",
        "MANUAL_OVERRIDE",
        name="savingsbaselinekind",
        native_enum=False,
    )

    # cost_records: primitive storage for raw cost/usage entries. Suitable for
    # rollups and aggregation pipelines downstream.
    op.create_table(
        "cost_records",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("ownership_mode", ownership_mode, nullable=False),
        sa.Column("cost_source", cost_source, nullable=False),
        sa.Column("provider", sa.String(length=120), nullable=False),
        sa.Column("category", sa.String(length=120), nullable=False),
        sa.Column("resource_ref", sa.String(length=255), nullable=True),
        sa.Column("usage_quantity", sa.Numeric(14, 4), nullable=False),
        sa.Column("usage_unit", sa.String(length=32), nullable=False),
        sa.Column("gross_cost_usd", sa.Numeric(14, 4), nullable=False),
        sa.Column("net_cost_usd", sa.Numeric(14, 4), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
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
            name=op.f("fk_cost_records_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_cost_records_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_cost_records_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_cost_records_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_cost_records")),
    )
    op.create_index(op.f("ix_cost_records_category"), "cost_records", ["category"], unique=False)
    op.create_index(
        op.f("ix_cost_records_cost_source"),
        "cost_records",
        ["cost_source"],
        unique=False,
    )
    op.create_index(
        op.f("ix_cost_records_environment_id"),
        "cost_records",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_cost_records_ownership_mode"),
        "cost_records",
        ["ownership_mode"],
        unique=False,
    )
    op.create_index(
        op.f("ix_cost_records_project_id"),
        "cost_records",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_cost_records_recorded_at"),
        "cost_records",
        ["recorded_at"],
        unique=False,
    )
    op.create_index(
        op.f("ix_cost_records_tenant_id"),
        "cost_records",
        ["tenant_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_cost_records_workspace_id"),
        "cost_records",
        ["workspace_id"],
        unique=False,
    )

    # savings_baseline_models: configuration for baseline models used to
    # calculate expected vs optimized spend.
    op.create_table(
        "savings_baseline_models",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("ownership_mode", ownership_mode, nullable=False),
        sa.Column("baseline_kind", savings_baseline_kind, nullable=False),
        sa.Column("model_key", sa.String(length=120), nullable=False),
        sa.Column("reference_window_days", sa.Integer(), nullable=False),
        sa.Column("parameters", sa.JSON(), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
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
            name=op.f("fk_savings_baseline_models_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_savings_baseline_models_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_savings_baseline_models_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_savings_baseline_models_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_savings_baseline_models")),
        sa.UniqueConstraint(
            "project_id",
            "model_key",
            name="uq_savings_baseline_models_project_key",
        ),
    )
    op.create_index(
        op.f("ix_savings_baseline_models_baseline_kind"),
        "savings_baseline_models",
        ["baseline_kind"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_baseline_models_environment_id"),
        "savings_baseline_models",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_baseline_models_model_key"),
        "savings_baseline_models",
        ["model_key"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_baseline_models_ownership_mode"),
        "savings_baseline_models",
        ["ownership_mode"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_baseline_models_project_id"),
        "savings_baseline_models",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_baseline_models_tenant_id"),
        "savings_baseline_models",
        ["tenant_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_baseline_models_workspace_id"),
        "savings_baseline_models",
        ["workspace_id"],
        unique=False,
    )

    # savings_records: computed/observed savings against baseline models
    op.create_table(
        "savings_records",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("baseline_model_id", sa.String(length=36), nullable=True),
        sa.Column("ownership_mode", ownership_mode, nullable=False),
        sa.Column("category", sa.String(length=120), nullable=False),
        sa.Column("gross_cost_usd", sa.Numeric(14, 4), nullable=False),
        sa.Column("optimized_cost_usd", sa.Numeric(14, 4), nullable=False),
        sa.Column("savings_usd", sa.Numeric(14, 4), nullable=False),
        sa.Column("savings_ratio", sa.Numeric(7, 4), nullable=False),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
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
            ["baseline_model_id"],
            ["savings_baseline_models.id"],
            name=op.f("fk_savings_records_baseline_model_id_savings_baseline_models"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["environment_id"],
            ["project_environments.id"],
            name=op.f("fk_savings_records_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_savings_records_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_savings_records_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_savings_records_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_savings_records")),
    )
    op.create_index(
        op.f("ix_savings_records_baseline_model_id"),
        "savings_records",
        ["baseline_model_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_records_category"),
        "savings_records",
        ["category"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_records_environment_id"),
        "savings_records",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_records_ownership_mode"),
        "savings_records",
        ["ownership_mode"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_records_project_id"),
        "savings_records",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_records_recorded_at"),
        "savings_records",
        ["recorded_at"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_records_tenant_id"),
        "savings_records",
        ["tenant_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_savings_records_workspace_id"),
        "savings_records",
        ["workspace_id"],
        unique=False,
    )

    # invoices and invoice_line_items: billing documents and their lines.
    op.create_table(
        "invoices",
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("ownership_mode", ownership_mode, nullable=False),
        sa.Column("invoice_number", sa.String(length=40), nullable=False),
        sa.Column("status", invoice_status, nullable=False),
        sa.Column("period_start", sa.Date(), nullable=False),
        sa.Column("period_end", sa.Date(), nullable=False),
        sa.Column("currency", sa.String(length=3), nullable=False),
        sa.Column("subtotal_usd", sa.Numeric(14, 4), nullable=False),
        sa.Column("total_savings_usd", sa.Numeric(14, 4), nullable=False),
        sa.Column("total_fees_usd", sa.Numeric(14, 4), nullable=False),
        sa.Column("total_due_usd", sa.Numeric(14, 4), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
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
            name=op.f("fk_invoices_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_invoices_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_invoices_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_invoices_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_invoices")),
        sa.UniqueConstraint("invoice_number", name="uq_invoices_invoice_number"),
    )
    op.create_index(
        op.f("ix_invoices_environment_id"),
        "invoices",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoices_invoice_number"),
        "invoices",
        ["invoice_number"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoices_ownership_mode"),
        "invoices",
        ["ownership_mode"],
        unique=False,
    )
    op.create_index(op.f("ix_invoices_period_end"), "invoices", ["period_end"], unique=False)
    op.create_index(op.f("ix_invoices_period_start"), "invoices", ["period_start"], unique=False)
    op.create_index(op.f("ix_invoices_project_id"), "invoices", ["project_id"], unique=False)
    op.create_index(op.f("ix_invoices_status"), "invoices", ["status"], unique=False)
    op.create_index(op.f("ix_invoices_tenant_id"), "invoices", ["tenant_id"], unique=False)
    op.create_index(op.f("ix_invoices_workspace_id"), "invoices", ["workspace_id"], unique=False)

    op.create_table(
        "invoice_line_items",
        sa.Column("invoice_id", sa.String(length=36), nullable=False),
        sa.Column("tenant_id", sa.String(length=36), nullable=False),
        sa.Column("workspace_id", sa.String(length=36), nullable=False),
        sa.Column("project_id", sa.String(length=36), nullable=False),
        sa.Column("environment_id", sa.String(length=36), nullable=True),
        sa.Column("position", sa.Integer(), nullable=False),
        sa.Column("line_item_type", invoice_line_item_type, nullable=False),
        sa.Column("description", sa.String(length=255), nullable=False),
        sa.Column("quantity", sa.Numeric(14, 4), nullable=False),
        sa.Column("unit", sa.String(length=32), nullable=False),
        sa.Column("unit_price_usd", sa.Numeric(14, 4), nullable=False),
        sa.Column("amount_usd", sa.Numeric(14, 4), nullable=False),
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
            name=op.f("fk_invoice_line_items_environment_id_project_environments"),
            ondelete="SET NULL",
        ),
        sa.ForeignKeyConstraint(
            ["invoice_id"],
            ["invoices.id"],
            name=op.f("fk_invoice_line_items_invoice_id_invoices"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["project_id"],
            ["projects.id"],
            name=op.f("fk_invoice_line_items_project_id_projects"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["tenant_id"],
            ["tenants.id"],
            name=op.f("fk_invoice_line_items_tenant_id_tenants"),
            ondelete="CASCADE",
        ),
        sa.ForeignKeyConstraint(
            ["workspace_id"],
            ["workspaces.id"],
            name=op.f("fk_invoice_line_items_workspace_id_workspaces"),
            ondelete="CASCADE",
        ),
        sa.PrimaryKeyConstraint("id", name=op.f("pk_invoice_line_items")),
        sa.UniqueConstraint("invoice_id", "position", name="uq_invoice_line_items_position"),
    )
    op.create_index(
        op.f("ix_invoice_line_items_environment_id"),
        "invoice_line_items",
        ["environment_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoice_line_items_invoice_id"),
        "invoice_line_items",
        ["invoice_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoice_line_items_line_item_type"),
        "invoice_line_items",
        ["line_item_type"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoice_line_items_position"),
        "invoice_line_items",
        ["position"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoice_line_items_project_id"),
        "invoice_line_items",
        ["project_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoice_line_items_tenant_id"),
        "invoice_line_items",
        ["tenant_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_invoice_line_items_workspace_id"),
        "invoice_line_items",
        ["workspace_id"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index(op.f("ix_invoice_line_items_workspace_id"), table_name="invoice_line_items")
    op.drop_index(op.f("ix_invoice_line_items_tenant_id"), table_name="invoice_line_items")
    op.drop_index(op.f("ix_invoice_line_items_project_id"), table_name="invoice_line_items")
    op.drop_index(op.f("ix_invoice_line_items_position"), table_name="invoice_line_items")
    op.drop_index(op.f("ix_invoice_line_items_line_item_type"), table_name="invoice_line_items")
    op.drop_index(op.f("ix_invoice_line_items_invoice_id"), table_name="invoice_line_items")
    op.drop_index(op.f("ix_invoice_line_items_environment_id"), table_name="invoice_line_items")
    op.drop_table("invoice_line_items")

    op.drop_index(op.f("ix_invoices_workspace_id"), table_name="invoices")
    op.drop_index(op.f("ix_invoices_tenant_id"), table_name="invoices")
    op.drop_index(op.f("ix_invoices_status"), table_name="invoices")
    op.drop_index(op.f("ix_invoices_project_id"), table_name="invoices")
    op.drop_index(op.f("ix_invoices_period_start"), table_name="invoices")
    op.drop_index(op.f("ix_invoices_period_end"), table_name="invoices")
    op.drop_index(op.f("ix_invoices_ownership_mode"), table_name="invoices")
    op.drop_index(op.f("ix_invoices_invoice_number"), table_name="invoices")
    op.drop_index(op.f("ix_invoices_environment_id"), table_name="invoices")
    op.drop_table("invoices")

    op.drop_index(op.f("ix_savings_records_workspace_id"), table_name="savings_records")
    op.drop_index(op.f("ix_savings_records_tenant_id"), table_name="savings_records")
    op.drop_index(op.f("ix_savings_records_recorded_at"), table_name="savings_records")
    op.drop_index(op.f("ix_savings_records_project_id"), table_name="savings_records")
    op.drop_index(op.f("ix_savings_records_ownership_mode"), table_name="savings_records")
    op.drop_index(op.f("ix_savings_records_environment_id"), table_name="savings_records")
    op.drop_index(op.f("ix_savings_records_category"), table_name="savings_records")
    op.drop_index(op.f("ix_savings_records_baseline_model_id"), table_name="savings_records")
    op.drop_table("savings_records")

    op.drop_index(
        op.f("ix_savings_baseline_models_workspace_id"),
        table_name="savings_baseline_models",
    )
    op.drop_index(
        op.f("ix_savings_baseline_models_tenant_id"),
        table_name="savings_baseline_models",
    )
    op.drop_index(
        op.f("ix_savings_baseline_models_project_id"),
        table_name="savings_baseline_models",
    )
    op.drop_index(
        op.f("ix_savings_baseline_models_ownership_mode"),
        table_name="savings_baseline_models",
    )
    op.drop_index(
        op.f("ix_savings_baseline_models_model_key"),
        table_name="savings_baseline_models",
    )
    op.drop_index(
        op.f("ix_savings_baseline_models_environment_id"),
        table_name="savings_baseline_models",
    )
    op.drop_index(
        op.f("ix_savings_baseline_models_baseline_kind"),
        table_name="savings_baseline_models",
    )
    op.drop_table("savings_baseline_models")

    op.drop_index(op.f("ix_cost_records_workspace_id"), table_name="cost_records")
    op.drop_index(op.f("ix_cost_records_tenant_id"), table_name="cost_records")
    op.drop_index(op.f("ix_cost_records_recorded_at"), table_name="cost_records")
    op.drop_index(op.f("ix_cost_records_project_id"), table_name="cost_records")
    op.drop_index(op.f("ix_cost_records_ownership_mode"), table_name="cost_records")
    op.drop_index(op.f("ix_cost_records_environment_id"), table_name="cost_records")
    op.drop_index(op.f("ix_cost_records_cost_source"), table_name="cost_records")
    op.drop_index(op.f("ix_cost_records_category"), table_name="cost_records")
    op.drop_table("cost_records")

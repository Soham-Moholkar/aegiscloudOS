"""Billing domain models."""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import (
    JSON,
    Date,
    DateTime,
    Enum,
    ForeignKey,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column

from services.database import Base, TimestampMixin, UUIDPrimaryKeyMixin
from services.projects.models import OwnershipMode
from services.utils import utcnow


class CostSource(StrEnum):
    CLOUD_PROVIDER = "cloud_provider"
    MODEL_PROVIDER = "model_provider"
    INTERNAL_OPS = "internal_ops"


class InvoiceStatus(StrEnum):
    DRAFT = "draft"
    ISSUED = "issued"
    PAID = "paid"
    VOID = "void"


class InvoiceLineItemType(StrEnum):
    USAGE = "usage"
    PLATFORM_FEE = "platform_fee"
    OPS_FEE = "ops_fee"
    COMMISSION = "commission"
    SAVINGS_CREDIT = "savings_credit"


class CostRecord(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "cost_records"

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
    ownership_mode: Mapped[OwnershipMode] = mapped_column(
        Enum(OwnershipMode, native_enum=False),
        index=True,
    )
    cost_source: Mapped[CostSource] = mapped_column(
        Enum(CostSource, native_enum=False),
        index=True,
    )
    provider: Mapped[str] = mapped_column(String(120))
    category: Mapped[str] = mapped_column(String(120), index=True)
    resource_ref: Mapped[str | None] = mapped_column(String(255), nullable=True)
    usage_quantity: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    usage_unit: Mapped[str] = mapped_column(String(32))
    gross_cost_usd: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    net_cost_usd: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        index=True,
    )
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    attributes: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class Invoice(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "invoices"
    __table_args__ = (UniqueConstraint("invoice_number", name="uq_invoices_invoice_number"),)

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
    ownership_mode: Mapped[OwnershipMode] = mapped_column(
        Enum(OwnershipMode, native_enum=False),
        index=True,
    )
    invoice_number: Mapped[str] = mapped_column(String(40), index=True)
    status: Mapped[InvoiceStatus] = mapped_column(
        Enum(InvoiceStatus, native_enum=False),
        default=InvoiceStatus.DRAFT,
        index=True,
    )
    period_start: Mapped[date] = mapped_column(Date, index=True)
    period_end: Mapped[date] = mapped_column(Date, index=True)
    currency: Mapped[str] = mapped_column(String(3), default="USD")
    subtotal_usd: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    total_savings_usd: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    total_fees_usd: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    total_due_usd: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class InvoiceLineItem(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "invoice_line_items"
    __table_args__ = (
        UniqueConstraint("invoice_id", "position", name="uq_invoice_line_items_position"),
    )

    invoice_id: Mapped[str] = mapped_column(
        ForeignKey("invoices.id", ondelete="CASCADE"),
        index=True,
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
    position: Mapped[int] = mapped_column(index=True)
    line_item_type: Mapped[InvoiceLineItemType] = mapped_column(
        Enum(InvoiceLineItemType, native_enum=False),
        index=True,
    )
    description: Mapped[str] = mapped_column(String(255))
    quantity: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    unit: Mapped[str] = mapped_column(String(32))
    unit_price_usd: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    amount_usd: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    attributes: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)

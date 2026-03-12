"""Savings and baseline-model domain models."""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from enum import StrEnum

from sqlalchemy import JSON, DateTime, Enum, ForeignKey, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from services.database import Base, TimestampMixin, UUIDPrimaryKeyMixin
from services.projects.models import OwnershipMode
from services.utils import utcnow


class SavingsBaselineKind(StrEnum):
    PROJECTED_WITHOUT_OPTIMIZATION = "projected_without_optimization"
    HISTORICAL_AVERAGE = "historical_average"
    MANUAL_OVERRIDE = "manual_override"


class SavingsBaselineModel(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "savings_baseline_models"
    __table_args__ = (
        UniqueConstraint("project_id", "model_key", name="uq_savings_baseline_models_project_key"),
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
    ownership_mode: Mapped[OwnershipMode] = mapped_column(
        Enum(OwnershipMode, native_enum=False),
        index=True,
    )
    baseline_kind: Mapped[SavingsBaselineKind] = mapped_column(
        Enum(SavingsBaselineKind, native_enum=False),
        index=True,
    )
    model_key: Mapped[str] = mapped_column(String(120), index=True)
    reference_window_days: Mapped[int] = mapped_column()
    parameters: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)


class SavingsRecord(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "savings_records"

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
    baseline_model_id: Mapped[str | None] = mapped_column(
        ForeignKey("savings_baseline_models.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    ownership_mode: Mapped[OwnershipMode] = mapped_column(
        Enum(OwnershipMode, native_enum=False),
        index=True,
    )
    category: Mapped[str] = mapped_column(String(120), index=True)
    gross_cost_usd: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    optimized_cost_usd: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    savings_usd: Mapped[Decimal] = mapped_column(Numeric(14, 4))
    savings_ratio: Mapped[Decimal] = mapped_column(Numeric(7, 4))
    recorded_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        index=True,
    )
    attributes: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)

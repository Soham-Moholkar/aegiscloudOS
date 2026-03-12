"""Provider capability registry models."""

from __future__ import annotations

from enum import StrEnum

from sqlalchemy import JSON, Boolean, Enum, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from services.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class CapabilityMaturity(StrEnum):
    EXPERIMENTAL = "experimental"
    BETA = "beta"
    GA = "ga"


class ProviderDomainCapability(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "provider_domain_capabilities"
    __table_args__ = (
        UniqueConstraint(
            "project_id",
            "provider_name",
            "domain_name",
            "capability_key",
            name="uq_provider_domain_capabilities_key",
        ),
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
    provider_name: Mapped[str] = mapped_column(String(120), index=True)
    domain_name: Mapped[str] = mapped_column(String(120), index=True)
    capability_key: Mapped[str] = mapped_column(String(120), index=True)
    capability_type: Mapped[str] = mapped_column(String(120))
    maturity: Mapped[CapabilityMaturity] = mapped_column(
        Enum(CapabilityMaturity, native_enum=False),
        default=CapabilityMaturity.BETA,
        index=True,
    )
    requires_approval: Mapped[bool] = mapped_column(Boolean, default=True)
    supports_dry_run: Mapped[bool] = mapped_column(Boolean, default=True)
    connector_key: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
    capability_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)

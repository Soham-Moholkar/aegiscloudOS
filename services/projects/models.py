"""Project and environment models."""

from __future__ import annotations

from enum import StrEnum

from sqlalchemy import Boolean, Enum, ForeignKey, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from services.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class OwnershipMode(StrEnum):
    MODE_A = "mode_a"
    MODE_B = "mode_b"


class Project(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "projects"
    __table_args__ = (UniqueConstraint("workspace_id", "slug", name="uq_projects_workspace_slug"),)

    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), index=True)
    workspace_id: Mapped[str] = mapped_column(
        ForeignKey("workspaces.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(120))
    slug: Mapped[str] = mapped_column(String(120))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    ownership_mode: Mapped[OwnershipMode] = mapped_column(
        Enum(OwnershipMode, native_enum=False),
        default=OwnershipMode.MODE_B,
    )


class ProjectEnvironment(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "project_environments"
    __table_args__ = (UniqueConstraint("project_id", "slug", name="uq_project_envs_project_slug"),)

    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), index=True)
    workspace_id: Mapped[str] = mapped_column(
        ForeignKey("workspaces.id", ondelete="CASCADE"), index=True
    )
    project_id: Mapped[str] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    name: Mapped[str] = mapped_column(String(120))
    slug: Mapped[str] = mapped_column(String(120))
    provider: Mapped[str] = mapped_column(String(64), default="aws")
    region: Mapped[str | None] = mapped_column(String(64), nullable=True)
    is_production: Mapped[bool] = mapped_column(Boolean, default=True)
    ownership_mode: Mapped[OwnershipMode] = mapped_column(
        Enum(OwnershipMode, native_enum=False),
        default=OwnershipMode.MODE_B,
    )

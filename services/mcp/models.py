"""MCP registration models."""

from __future__ import annotations

from enum import StrEnum

from sqlalchemy import JSON, Enum, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from services.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class MCPServerStatus(StrEnum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    ERROR = "error"


class MCPServerRegistration(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "mcp_server_registrations"
    __table_args__ = (
        UniqueConstraint("project_id", "name", name="uq_mcp_server_registrations_name"),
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
    name: Mapped[str] = mapped_column(String(120), index=True)
    transport: Mapped[str] = mapped_column(String(64))
    endpoint_url: Mapped[str] = mapped_column(String(255))
    auth_scheme: Mapped[str] = mapped_column(String(64))
    connector_ref: Mapped[str | None] = mapped_column(String(120), nullable=True)
    status: Mapped[MCPServerStatus] = mapped_column(
        Enum(MCPServerStatus, native_enum=False),
        default=MCPServerStatus.ACTIVE,
        index=True,
    )
    capabilities: Mapped[list[str]] = mapped_column(JSON, default=list)
    scopes: Mapped[list[str]] = mapped_column(JSON, default=list)
    registration_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)

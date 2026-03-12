"""Authentication and API key models."""

from __future__ import annotations

from datetime import datetime
from enum import StrEnum

from sqlalchemy import JSON, Boolean, DateTime, Enum, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from services.database import Base, TimestampMixin, UUIDPrimaryKeyMixin


class ApiKeyKind(StrEnum):
    PUBLISHABLE = "publishable"
    SECRET = "secret"


class AuthSource(StrEnum):
    DEMO = "demo"
    LOCAL = "local"
    SSO = "sso"


class PermissionScope(StrEnum):
    TENANT = "tenant"
    WORKSPACE = "workspace"
    PROJECT = "project"
    ENVIRONMENT = "environment"


class IdentityUser(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "identity_users"

    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(160))
    auth_source: Mapped[AuthSource] = mapped_column(
        Enum(AuthSource, native_enum=False),
        default=AuthSource.DEMO,
        index=True,
    )
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class PermissionDefinition(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "permission_definitions"

    permission_key: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
    scope: Mapped[PermissionScope] = mapped_column(
        Enum(PermissionScope, native_enum=False),
        default=PermissionScope.PROJECT,
        index=True,
    )


class AuthRole(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "auth_roles"

    role_key: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str | None] = mapped_column(String(255), nullable=True)
    permission_keys: Mapped[list[str]] = mapped_column(JSON, default=list)
    is_system: Mapped[bool] = mapped_column(Boolean, default=True)


class WorkspaceMembership(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "workspace_memberships"

    user_id: Mapped[str] = mapped_column(
        ForeignKey("identity_users.id", ondelete="CASCADE"),
        index=True,
    )
    role_id: Mapped[str | None] = mapped_column(
        ForeignKey("auth_roles.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), index=True)
    workspace_id: Mapped[str] = mapped_column(
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        index=True,
    )
    project_id: Mapped[str | None] = mapped_column(
        ForeignKey("projects.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    environment_id: Mapped[str | None] = mapped_column(
        ForeignKey("project_environments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    membership_source: Mapped[AuthSource] = mapped_column(
        Enum(AuthSource, native_enum=False),
        default=AuthSource.DEMO,
        index=True,
    )
    permission_overrides: Mapped[list[str]] = mapped_column(JSON, default=list)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class AuthSession(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "auth_sessions"

    user_id: Mapped[str | None] = mapped_column(
        ForeignKey("identity_users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    membership_id: Mapped[str | None] = mapped_column(
        ForeignKey("workspace_memberships.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), index=True)
    workspace_id: Mapped[str] = mapped_column(
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        index=True,
    )
    project_id: Mapped[str] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    environment_id: Mapped[str | None] = mapped_column(
        ForeignKey("project_environments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    subject_id: Mapped[str] = mapped_column(String(120), index=True)
    subject_email: Mapped[str | None] = mapped_column(String(255), nullable=True)
    token_hash: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    scopes: Mapped[list[str]] = mapped_column(JSON, default=list)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class ApiKey(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "api_keys"

    tenant_id: Mapped[str] = mapped_column(ForeignKey("tenants.id", ondelete="CASCADE"), index=True)
    workspace_id: Mapped[str] = mapped_column(
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        index=True,
    )
    project_id: Mapped[str] = mapped_column(
        ForeignKey("projects.id", ondelete="CASCADE"), index=True
    )
    environment_id: Mapped[str | None] = mapped_column(
        ForeignKey("project_environments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    key_kind: Mapped[ApiKeyKind] = mapped_column(Enum(ApiKeyKind, native_enum=False), index=True)
    label: Mapped[str] = mapped_column(String(120))
    key_prefix: Mapped[str] = mapped_column(String(24), index=True)
    key_hash: Mapped[str] = mapped_column(String(128), unique=True, index=True)
    scopes: Mapped[list[str]] = mapped_column(JSON, default=list)
    created_by_subject: Mapped[str] = mapped_column(String(120))
    last_used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

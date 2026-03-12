"""Communication center models."""

from __future__ import annotations

from enum import StrEnum

from services.database import Base, TimestampMixin, UUIDPrimaryKeyMixin
from sqlalchemy import JSON, Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column


class CommunicationThreadType(StrEnum):
    SUPPORT = "support"
    INCIDENT = "incident"
    APPROVAL = "approval"
    CHANGE_REQUEST = "change_request"
    MAINTENANCE = "maintenance"
    RELEASE = "release"


class CommunicationThreadStatus(StrEnum):
    OPEN = "open"
    MONITORING = "monitoring"
    RESOLVED = "resolved"
    SCHEDULED = "scheduled"


class CommunicationAuthorRole(StrEnum):
    CLIENT = "client"
    OPERATOR = "operator"
    SYSTEM = "system"


class CommunicationThread(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "communication_threads"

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
    thread_type: Mapped[CommunicationThreadType] = mapped_column(
        Enum(CommunicationThreadType, native_enum=False),
        index=True,
    )
    status: Mapped[CommunicationThreadStatus] = mapped_column(
        Enum(CommunicationThreadStatus, native_enum=False),
        default=CommunicationThreadStatus.OPEN,
        index=True,
    )
    title: Mapped[str] = mapped_column(String(160))
    summary: Mapped[str | None] = mapped_column(String(255), nullable=True)
    unread_count: Mapped[int] = mapped_column(default=0)
    related_entity_type: Mapped[str | None] = mapped_column(String(64), nullable=True)
    related_entity_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    participants: Mapped[list[str]] = mapped_column(JSON, default=list)
    tags: Mapped[list[str]] = mapped_column(JSON, default=list)
    thread_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class CommunicationMessage(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "communication_messages"

    thread_id: Mapped[str] = mapped_column(
        ForeignKey("communication_threads.id", ondelete="CASCADE"),
        index=True,
    )
    actor_role: Mapped[CommunicationAuthorRole] = mapped_column(
        Enum(CommunicationAuthorRole, native_enum=False),
        index=True,
    )
    actor_name: Mapped[str] = mapped_column(String(120))
    body: Mapped[str] = mapped_column(Text)
    attachments: Mapped[list[dict[str, object]]] = mapped_column(JSON, default=list)
    message_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)

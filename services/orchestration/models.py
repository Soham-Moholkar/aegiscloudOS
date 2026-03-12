"""Orchestration action models."""

from __future__ import annotations

from datetime import datetime
from enum import StrEnum

from sqlalchemy import JSON, DateTime, Enum, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from services.database import Base, TimestampMixin, UUIDPrimaryKeyMixin
from services.utils import utcnow


class RiskLevel(StrEnum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class ApprovalState(StrEnum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    NOT_REQUIRED = "not-required"


class ActionExecutionStatus(StrEnum):
    PENDING = "pending"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    FAILED = "failed"
    CANCELLED = "cancelled"


class ActionVerificationStatus(StrEnum):
    PENDING = "pending"
    PASSED = "passed"
    FAILED = "failed"


class ActionPlan(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "action_plans"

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
    runtime_node_id: Mapped[str | None] = mapped_column(
        ForeignKey("runtime_graph_nodes.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    capability_id: Mapped[str | None] = mapped_column(
        ForeignKey("provider_domain_capabilities.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    mcp_server_id: Mapped[str | None] = mapped_column(
        ForeignKey("mcp_server_registrations.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    action_type: Mapped[str] = mapped_column(String(120), index=True)
    target_ref: Mapped[str] = mapped_column(String(255))
    rationale: Mapped[str] = mapped_column(String(400))
    desired_outcome: Mapped[str | None] = mapped_column(String(400), nullable=True)
    risk_level: Mapped[RiskLevel] = mapped_column(
        Enum(RiskLevel, native_enum=False),
        default=RiskLevel.MEDIUM,
        index=True,
    )
    approval_state: Mapped[ApprovalState] = mapped_column(
        Enum(ApprovalState, native_enum=False),
        default=ApprovalState.PENDING,
        index=True,
    )
    provider_hint: Mapped[str | None] = mapped_column(String(120), nullable=True)
    requested_by_subject: Mapped[str] = mapped_column(String(120))
    plan_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class ActionExecution(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "action_executions"

    action_plan_id: Mapped[str] = mapped_column(
        ForeignKey("action_plans.id", ondelete="CASCADE"),
        index=True,
    )
    status: Mapped[ActionExecutionStatus] = mapped_column(
        Enum(ActionExecutionStatus, native_enum=False),
        default=ActionExecutionStatus.PENDING,
        index=True,
    )
    executor_kind: Mapped[str] = mapped_column(String(120))
    run_reference: Mapped[str | None] = mapped_column(String(255), nullable=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utcnow,
        index=True,
    )
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    execution_metadata: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)


class ActionVerification(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "action_verifications"

    action_execution_id: Mapped[str] = mapped_column(
        ForeignKey("action_executions.id", ondelete="CASCADE"),
        index=True,
    )
    verification_status: Mapped[ActionVerificationStatus] = mapped_column(
        Enum(ActionVerificationStatus, native_enum=False),
        default=ActionVerificationStatus.PENDING,
        index=True,
    )
    verifier_type: Mapped[str] = mapped_column(String(120))
    summary: Mapped[str | None] = mapped_column(String(400), nullable=True)
    evidence: Mapped[dict[str, object]] = mapped_column(JSON, default=dict)
    verified_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

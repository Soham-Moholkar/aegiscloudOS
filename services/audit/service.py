"""Audit event helpers."""

from __future__ import annotations

from sqlalchemy.orm import Session

from services.audit.models import AuditEvent


def record_audit_event(
    session: Session,
    *,
    actor_type: str,
    actor_id: str,
    action: str,
    target_type: str,
    target_id: str,
    severity: str = "info",
    correlation_id: str | None = None,
    tenant_id: str | None = None,
    workspace_id: str | None = None,
    project_id: str | None = None,
    environment_id: str | None = None,
    ip_address: str | None = None,
    summary: str | None = None,
    payload: dict[str, object] | None = None,
) -> AuditEvent:
    event = AuditEvent(
        actor_type=actor_type,
        actor_id=actor_id,
        action=action,
        target_type=target_type,
        target_id=target_id,
        severity=severity,
        correlation_id=correlation_id,
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        ip_address=ip_address,
        summary=summary,
        payload=payload or {},
    )
    session.add(event)
    session.flush()
    return event

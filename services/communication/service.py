"""Communication center helpers."""

from __future__ import annotations

from services.communication.models import (
    CommunicationAuthorRole,
    CommunicationMessage,
    CommunicationThread,
    CommunicationThreadStatus,
    CommunicationThreadType,
)
from sqlalchemy import select
from sqlalchemy.orm import Session


def create_thread(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    thread_type: CommunicationThreadType,
    title: str,
    summary: str | None,
    participants: list[str] | None = None,
    tags: list[str] | None = None,
    related_entity_type: str | None = None,
    related_entity_id: str | None = None,
    status: CommunicationThreadStatus = CommunicationThreadStatus.OPEN,
    thread_metadata: dict[str, object] | None = None,
) -> CommunicationThread:
    thread = CommunicationThread(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        thread_type=thread_type,
        status=status,
        title=title,
        summary=summary,
        participants=participants or [],
        tags=tags or [],
        related_entity_type=related_entity_type,
        related_entity_id=related_entity_id,
        thread_metadata=thread_metadata or {},
    )
    session.add(thread)
    session.flush()
    return thread


def post_message(
    session: Session,
    *,
    thread_id: str,
    actor_role: CommunicationAuthorRole,
    actor_name: str,
    body: str,
    attachments: list[dict[str, object]] | None = None,
    message_metadata: dict[str, object] | None = None,
) -> CommunicationMessage:
    thread = session.get(CommunicationThread, thread_id)
    if thread is None:
        raise ValueError("Communication thread was not found.")

    message = CommunicationMessage(
        thread_id=thread_id,
        actor_role=actor_role,
        actor_name=actor_name,
        body=body,
        attachments=attachments or [],
        message_metadata=message_metadata or {},
    )
    thread.unread_count += 1
    session.add(message)
    session.flush()
    return message


def list_threads(session: Session, *, project_id: str) -> list[CommunicationThread]:
    query = (
        select(CommunicationThread)
        .where(CommunicationThread.project_id == project_id)
        .order_by(CommunicationThread.updated_at.desc(), CommunicationThread.created_at.desc())
    )
    return list(session.scalars(query))


def list_messages(session: Session, *, thread_id: str) -> list[CommunicationMessage]:
    query = (
        select(CommunicationMessage)
        .where(CommunicationMessage.thread_id == thread_id)
        .order_by(CommunicationMessage.created_at.asc())
    )
    return list(session.scalars(query))

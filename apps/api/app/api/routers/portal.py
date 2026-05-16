"""Portal page data and communication endpoints."""

from __future__ import annotations

import csv
import io

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import PlainTextResponse
from services.audit.service import record_audit_event
from services.auth.models import AuthSession
from services.communication.models import (
    CommunicationAuthorRole,
    CommunicationThread,
    CommunicationThreadStatus,
    CommunicationThreadType,
)
from services.communication.service import create_thread, post_message
from services.portal.feature_map import build_portal_feature_map
from services.portal.service import build_portal_context_payload, build_portal_page
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.dependencies import (
    SessionAccessContext,
    assert_context_access,
    get_correlation_id,
    get_db,
    require_auth_session,
    require_permission,
)
from app.api.schemas import (
    CreateCommunicationMessageRequest,
    CreateCommunicationThreadRequest,
    PortalContextResponse,
    PortalFeatureMapResponse,
    PortalItemResponse,
    PortalPageResponse,
)

router = APIRouter(
    prefix="/portal",
    tags=["portal"],
    dependencies=[Depends(require_permission("portal:read"))],
)


@router.get("/context", response_model=PortalContextResponse)
def get_portal_context(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalContextResponse:
    return PortalContextResponse(
        **build_portal_context_payload(
            db,
            auth_session,
            project_id=project_id,
            environment_id=environment_id,
        )
    )


@router.get("/features", response_model=PortalFeatureMapResponse)
def get_portal_features() -> PortalFeatureMapResponse:
    return PortalFeatureMapResponse(**build_portal_feature_map())


def _page_response(
    db: Session,
    auth_session: AuthSession,
    *,
    page_key: str,
    project_id: str | None,
    environment_id: str | None,
    query: str | None = None,
    thread_id: str | None = None,
) -> PortalPageResponse:
    return PortalPageResponse(
        **build_portal_page(
            db,
            auth_session,
            page_key=page_key,
            project_id=project_id,
            environment_id=environment_id,
            query=query,
            thread_id=thread_id,
        )
    )


@router.get("/overview", response_model=PortalPageResponse)
def get_portal_overview(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalPageResponse:
    return _page_response(
        db,
        auth_session,
        page_key="overview",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/operations", response_model=PortalPageResponse)
def get_operations_page(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalPageResponse:
    return _page_response(
        db,
        auth_session,
        page_key="operations",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/cloud-autopilot", response_model=PortalPageResponse)
def get_cloud_autopilot_page(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalPageResponse:
    return _page_response(
        db,
        auth_session,
        page_key="cloud-autopilot",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/ai-intelligence", response_model=PortalPageResponse)
def get_ai_intelligence_page(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalPageResponse:
    return _page_response(
        db,
        auth_session,
        page_key="ai-intelligence",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/finance", response_model=PortalPageResponse)
def get_finance_page(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalPageResponse:
    return _page_response(
        db,
        auth_session,
        page_key="finance",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/orchestration", response_model=PortalPageResponse)
def get_orchestration_page(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalPageResponse:
    return _page_response(
        db,
        auth_session,
        page_key="orchestration",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/security", response_model=PortalPageResponse)
def get_security_page(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalPageResponse:
    return _page_response(
        db,
        auth_session,
        page_key="security",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/audit", response_model=PortalPageResponse)
def get_audit_page(
    project_id: str | None = None,
    environment_id: str | None = None,
    query: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalPageResponse:
    return _page_response(
        db,
        auth_session,
        page_key="audit",
        project_id=project_id,
        environment_id=environment_id,
        query=query,
    )


@router.get("/audit/export", response_class=PlainTextResponse)
def export_audit_page(
    project_id: str | None = None,
    environment_id: str | None = None,
    query: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    _access: SessionAccessContext = Depends(require_permission("audit:export")),
) -> PlainTextResponse:
    page = _page_response(
        db,
        auth_session,
        page_key="audit",
        project_id=project_id,
        environment_id=environment_id,
        query=query,
    )
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["title", "subtitle", "detail", "status"])
    for section in page.sections:
        for item in section.items:
            writer.writerow([item.title, item.subtitle or "", item.detail or "", item.status or ""])
    return PlainTextResponse(output.getvalue(), media_type="text/csv")


@router.get("/integrations", response_model=PortalPageResponse)
def get_integrations_page(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalPageResponse:
    return _page_response(
        db,
        auth_session,
        page_key="integrations",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/database", response_model=PortalPageResponse)
def get_database_page(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalPageResponse:
    return _page_response(
        db,
        auth_session,
        page_key="database",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/communication", response_model=PortalPageResponse)
def get_communication_page(
    project_id: str | None = None,
    environment_id: str | None = None,
    thread_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> PortalPageResponse:
    return _page_response(
        db,
        auth_session,
        page_key="communication",
        project_id=project_id,
        environment_id=environment_id,
        thread_id=thread_id,
    )


@router.post(
    "/communication/threads", response_model=PortalItemResponse, status_code=status.HTTP_201_CREATED
)
def create_communication_thread_endpoint(
    payload: CreateCommunicationThreadRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    access_context: SessionAccessContext = Depends(require_permission("portal:write")),
    correlation_id: str = Depends(get_correlation_id),
) -> PortalItemResponse:
    assert_context_access(
        db,
        access_context.auth_session,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
    )
    try:
        thread = create_thread(
            db,
            tenant_id=payload.tenant_id,
            workspace_id=payload.workspace_id,
            project_id=payload.project_id,
            environment_id=payload.environment_id,
            thread_type=CommunicationThreadType(payload.thread_type),
            title=payload.title,
            summary=payload.summary,
            participants=payload.participants,
            tags=payload.tags,
            related_entity_type=payload.related_entity_type,
            related_entity_id=payload.related_entity_id,
            status=CommunicationThreadStatus.OPEN,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(error)
        ) from error

    record_audit_event(
        db,
        actor_type="user",
        actor_id=auth_session.subject_email or auth_session.subject_id,
        action="communication.thread.created",
        target_type="communication_thread",
        target_id=thread.id,
        correlation_id=correlation_id,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        summary=f"Created communication thread {payload.title}.",
    )
    db.commit()
    return PortalItemResponse(
        id=thread.id,
        title=thread.title,
        subtitle=thread.thread_type.value,
        detail=thread.summary,
        status=thread.status.value,
        tags=thread.tags,
        metrics={"unread": thread.unread_count},
    )


@router.post(
    "/communication/threads/{thread_id}/messages",
    response_model=PortalItemResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_communication_message_endpoint(
    thread_id: str,
    payload: CreateCommunicationMessageRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
    access_context: SessionAccessContext = Depends(require_permission("portal:write")),
    correlation_id: str = Depends(get_correlation_id),
) -> PortalItemResponse:
    thread = db.scalar(select(CommunicationThread).where(CommunicationThread.id == thread_id))
    if thread is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Communication thread was not found.",
        )
    assert_context_access(
        db,
        access_context.auth_session,
        tenant_id=thread.tenant_id,
        workspace_id=thread.workspace_id,
        project_id=thread.project_id,
        environment_id=thread.environment_id,
    )
    try:
        message = post_message(
            db,
            thread_id=thread_id,
            actor_role=CommunicationAuthorRole(payload.actor_role),
            actor_name=payload.actor_name,
            body=payload.body,
            attachments=payload.attachments,
        )
    except ValueError as error:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(error)
        ) from error

    record_audit_event(
        db,
        actor_type="user",
        actor_id=auth_session.subject_email or auth_session.subject_id,
        action="communication.message.created",
        target_type="communication_thread",
        target_id=thread_id,
        correlation_id=correlation_id,
        tenant_id=auth_session.tenant_id,
        workspace_id=auth_session.workspace_id,
        project_id=auth_session.project_id,
        environment_id=auth_session.environment_id,
        summary=f"Posted message to thread {thread_id}.",
    )
    db.commit()
    return PortalItemResponse(
        id=message.id,
        title=message.actor_name,
        subtitle=message.actor_role.value,
        detail=message.body,
        status=message.created_at.isoformat(),
        metrics={"attachments": len(message.attachments)},
    )

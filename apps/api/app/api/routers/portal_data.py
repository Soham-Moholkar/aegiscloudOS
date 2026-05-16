"""Typed dashboard surfaces and live stream endpoints for the portal."""

from __future__ import annotations

import json
import time
from collections.abc import Iterator
from types import SimpleNamespace

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from services.auth.models import AuthSession
from services.portal.surfaces import build_dashboard_surface, build_live_envelope
from sqlalchemy.orm import Session

from app.api.dependencies import (
    get_correlation_id,
    get_db,
    require_auth_session,
    require_permission,
)
from app.api.schemas import DashboardSurfaceResponse
from app.db.session import get_session_factory

router = APIRouter(
    prefix="/portal-data",
    tags=["portal-data"],
    dependencies=[Depends(require_permission("portal:read"))],
)


def _surface_response(
    db: Session,
    auth_session: AuthSession,
    *,
    section: str,
    project_id: str | None,
    environment_id: str | None,
    query: str | None = None,
    thread_id: str | None = None,
    table_name: str | None = None,
) -> DashboardSurfaceResponse:
    return DashboardSurfaceResponse(
        **build_dashboard_surface(
            db,
            auth_session,
            section=section,
            project_id=project_id,
            environment_id=environment_id,
            query=query,
            thread_id=thread_id,
            table_name=table_name,
        )
    )


@router.get("/overview", response_model=DashboardSurfaceResponse)
def get_overview_surface(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> DashboardSurfaceResponse:
    return _surface_response(
        db,
        auth_session,
        section="overview",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/operations", response_model=DashboardSurfaceResponse)
def get_operations_surface(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> DashboardSurfaceResponse:
    return _surface_response(
        db,
        auth_session,
        section="operations",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/cloud-autopilot", response_model=DashboardSurfaceResponse)
def get_cloud_autopilot_surface(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> DashboardSurfaceResponse:
    return _surface_response(
        db,
        auth_session,
        section="cloud-autopilot",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/ai-intelligence", response_model=DashboardSurfaceResponse)
def get_ai_surface(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> DashboardSurfaceResponse:
    return _surface_response(
        db,
        auth_session,
        section="ai-intelligence",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/finance", response_model=DashboardSurfaceResponse)
def get_finance_surface(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> DashboardSurfaceResponse:
    return _surface_response(
        db,
        auth_session,
        section="finance",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/orchestration", response_model=DashboardSurfaceResponse)
def get_orchestration_surface(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> DashboardSurfaceResponse:
    return _surface_response(
        db,
        auth_session,
        section="orchestration",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/database", response_model=DashboardSurfaceResponse)
def get_database_surface(
    project_id: str | None = None,
    environment_id: str | None = None,
    table: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> DashboardSurfaceResponse:
    return _surface_response(
        db,
        auth_session,
        section="database",
        project_id=project_id,
        environment_id=environment_id,
        table_name=table,
    )


@router.get("/security", response_model=DashboardSurfaceResponse)
def get_security_surface(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> DashboardSurfaceResponse:
    return _surface_response(
        db,
        auth_session,
        section="security",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/audit", response_model=DashboardSurfaceResponse)
def get_audit_surface(
    project_id: str | None = None,
    environment_id: str | None = None,
    query: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> DashboardSurfaceResponse:
    return _surface_response(
        db,
        auth_session,
        section="audit",
        project_id=project_id,
        environment_id=environment_id,
        query=query,
    )


@router.get("/integrations", response_model=DashboardSurfaceResponse)
def get_integrations_surface(
    project_id: str | None = None,
    environment_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> DashboardSurfaceResponse:
    return _surface_response(
        db,
        auth_session,
        section="integrations",
        project_id=project_id,
        environment_id=environment_id,
    )


@router.get("/communication", response_model=DashboardSurfaceResponse)
def get_communication_surface(
    project_id: str | None = None,
    environment_id: str | None = None,
    thread_id: str | None = None,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> DashboardSurfaceResponse:
    return _surface_response(
        db,
        auth_session,
        section="communication",
        project_id=project_id,
        environment_id=environment_id,
        thread_id=thread_id,
    )


def _stream_events(
    *,
    auth_snapshot: dict[str, object],
    correlation_id: str,
    project_id: str | None,
    environment_id: str | None,
) -> Iterator[str]:
    session_factory = get_session_factory()
    previous_marker = ""
    while True:
        db = session_factory()
        try:
            auth_session = SimpleNamespace(**auth_snapshot)
            payload = build_live_envelope(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                correlation_id=correlation_id,
            )
            marker = json.dumps(payload["latest_ids"], sort_keys=True)
            if marker != previous_marker:
                previous_marker = marker
                event = f"event: portal_update\ndata: {json.dumps(payload)}\n\n"
            else:
                event = f"event: heartbeat\ndata: {json.dumps(payload)}\n\n"
        finally:
            db.close()
        yield event
        time.sleep(8)


@router.get("/stream")
def stream_portal_events(
    project_id: str | None = None,
    environment_id: str | None = None,
    auth_session: AuthSession = Depends(require_auth_session),
    correlation_id: str = Depends(get_correlation_id),
) -> StreamingResponse:
    auth_snapshot = {
        "user_id": auth_session.user_id,
        "membership_id": auth_session.membership_id,
        "tenant_id": auth_session.tenant_id,
        "workspace_id": auth_session.workspace_id,
        "project_id": auth_session.project_id,
        "environment_id": auth_session.environment_id,
        "subject_id": auth_session.subject_id,
        "subject_email": auth_session.subject_email,
    }
    return StreamingResponse(
        _stream_events(
            auth_snapshot=auth_snapshot,
            correlation_id=correlation_id,
            project_id=project_id,
            environment_id=environment_id,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )

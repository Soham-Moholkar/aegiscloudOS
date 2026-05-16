"""Dashboard query endpoints backed by telemetry."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from services.analytics.service import build_dashboard_overview
from services.auth.models import ApiKey, ApiKeyKind
from services.telemetry.service import fetch_project_events
from sqlalchemy.orm import Session

from app.api.dependencies import assert_api_key_context_access, get_db, require_api_key
from app.api.schemas import DashboardEventResponse, DashboardOverviewResponse

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("/overview", response_model=DashboardOverviewResponse)
def get_dashboard_overview(
    project_id: str = Query(..., min_length=1),
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
) -> DashboardOverviewResponse:
    assert_api_key_context_access(
        api_key,
        project_id=project_id,
        required_scope="metrics:read",
    )
    overview = build_dashboard_overview(db, project_id=project_id)
    return DashboardOverviewResponse(
        project_id=overview.project_id,
        total_events=overview.total_events,
        web_events=overview.web_events,
        server_events=overview.server_events,
        custom_events=overview.custom_events,
        recent_event_names=overview.recent_event_names,
    )


@router.get("/events", response_model=list[DashboardEventResponse])
def list_dashboard_events(
    project_id: str = Query(..., min_length=1),
    limit: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
) -> list[DashboardEventResponse]:
    assert_api_key_context_access(
        api_key,
        project_id=project_id,
        required_scope="metrics:read",
    )
    events = fetch_project_events(db, project_id=project_id, limit=limit)
    return [
        DashboardEventResponse(
            id=event.id,
            source=event.source,
            event_name=event.event_name,
            occurred_at=event.occurred_at.isoformat(),
            received_at=event.received_at.isoformat(),
            correlation_id=event.correlation_id,
            properties=event.properties,
        )
        for event in events
    ]

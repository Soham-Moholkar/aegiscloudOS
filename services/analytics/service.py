"""Dashboard-facing analytics queries."""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.orm import Session

from services.telemetry.models import TelemetrySource
from services.telemetry.service import count_project_events, fetch_project_events


@dataclass(slots=True)
class DashboardOverview:
    project_id: str
    total_events: int
    web_events: int
    server_events: int
    custom_events: int
    recent_event_names: list[str]


def build_dashboard_overview(session: Session, *, project_id: str) -> DashboardOverview:
    recent_events = fetch_project_events(session, project_id=project_id, limit=8)
    return DashboardOverview(
        project_id=project_id,
        total_events=count_project_events(session, project_id=project_id),
        web_events=count_project_events(
            session,
            project_id=project_id,
            source=TelemetrySource.WEB,
        ),
        server_events=count_project_events(
            session,
            project_id=project_id,
            source=TelemetrySource.SERVER,
        ),
        custom_events=count_project_events(
            session,
            project_id=project_id,
            source=TelemetrySource.CUSTOM,
        ),
        recent_event_names=[event.event_name for event in recent_events],
    )

"""Telemetry ingestion and query helpers."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from services.auth.models import ApiKey
from services.telemetry.models import TelemetryEvent, TelemetrySource
from services.utils import ensure_utc, utcnow


@dataclass(slots=True)
class EventInput:
    event_name: str
    occurred_at: datetime
    properties: dict[str, object]
    correlation_id: str | None = None
    request_id: str | None = None
    session_id: str | None = None


def ingest_events(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    api_key: ApiKey,
    source: TelemetrySource,
    request_correlation_id: str,
    events: list[EventInput],
) -> list[TelemetryEvent]:
    records: list[TelemetryEvent] = []
    received_at = utcnow()

    for event in events:
        record = TelemetryEvent(
            tenant_id=tenant_id,
            workspace_id=workspace_id,
            project_id=project_id,
            environment_id=environment_id,
            api_key_id=api_key.id,
            source=source,
            event_name=event.event_name,
            occurred_at=ensure_utc(event.occurred_at),
            received_at=received_at,
            correlation_id=event.correlation_id or request_correlation_id,
            request_id=event.request_id,
            session_id=event.session_id,
            properties=event.properties,
        )
        session.add(record)
        records.append(record)

    session.flush()
    return records


def fetch_project_events(
    session: Session,
    *,
    project_id: str,
    source: TelemetrySource | None = None,
    limit: int = 20,
) -> list[TelemetryEvent]:
    query = select(TelemetryEvent).where(TelemetryEvent.project_id == project_id)
    if source is not None:
        query = query.where(TelemetryEvent.source == source)

    query = query.order_by(TelemetryEvent.received_at.desc()).limit(limit)
    return list(session.scalars(query))


def count_project_events(
    session: Session,
    *,
    project_id: str,
    source: TelemetrySource | None = None,
) -> int:
    query = select(func.count(TelemetryEvent.id)).where(TelemetryEvent.project_id == project_id)
    if source is not None:
        query = query.where(TelemetryEvent.source == source)
    return int(session.scalar(query) or 0)

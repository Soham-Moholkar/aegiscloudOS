"""Telemetry ingestion endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, status
from services.audit.service import record_audit_event
from services.auth.models import ApiKey, ApiKeyKind
from services.telemetry.models import TelemetrySource
from services.telemetry.service import EventInput, ingest_events
from sqlalchemy.orm import Session

from app.api.dependencies import get_correlation_id, get_db, require_api_key
from app.api.schemas import TelemetryBatchRequest, TelemetryIngestResponse

router = APIRouter(prefix="/telemetry", tags=["telemetry"])


def _persist_batch(
    payload: TelemetryBatchRequest,
    *,
    db: Session,
    api_key: ApiKey,
    source: TelemetrySource,
    correlation_id: str,
) -> TelemetryIngestResponse:
    records = ingest_events(
        db,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        api_key=api_key,
        source=source,
        request_correlation_id=correlation_id,
        events=[
            EventInput(
                event_name=event.event_name,
                occurred_at=event.occurred_at,
                properties=event.properties,
                correlation_id=event.correlation_id,
                request_id=event.request_id,
                session_id=event.session_id,
            )
            for event in payload.events
        ],
    )
    if source in {TelemetrySource.SERVER, TelemetrySource.CUSTOM}:
        record_audit_event(
            db,
            actor_type="api_key",
            actor_id=api_key.id,
            action=f"telemetry.ingest.{source.value}",
            target_type="project",
            target_id=payload.project_id,
            correlation_id=correlation_id,
            tenant_id=payload.tenant_id,
            workspace_id=payload.workspace_id,
            project_id=payload.project_id,
            environment_id=payload.environment_id,
            summary=f"Ingested {len(records)} {source.value} telemetry events.",
            payload={
                "accepted": len(records),
                "event_names": [record.event_name for record in records],
            },
        )
    db.commit()
    return TelemetryIngestResponse(
        accepted=len(records),
        source=source,
        project_id=payload.project_id,
    )


@router.post(
    "/web",
    response_model=TelemetryIngestResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def ingest_web_telemetry(
    payload: TelemetryBatchRequest,
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.PUBLISHABLE)),
    correlation_id: str = Depends(get_correlation_id),
) -> TelemetryIngestResponse:
    return _persist_batch(
        payload,
        db=db,
        api_key=api_key,
        source=TelemetrySource.WEB,
        correlation_id=correlation_id,
    )


@router.post(
    "/server",
    response_model=TelemetryIngestResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def ingest_server_telemetry(
    payload: TelemetryBatchRequest,
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
    correlation_id: str = Depends(get_correlation_id),
) -> TelemetryIngestResponse:
    return _persist_batch(
        payload,
        db=db,
        api_key=api_key,
        source=TelemetrySource.SERVER,
        correlation_id=correlation_id,
    )


@router.post(
    "/custom",
    response_model=TelemetryIngestResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def ingest_custom_telemetry(
    payload: TelemetryBatchRequest,
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
    correlation_id: str = Depends(get_correlation_id),
) -> TelemetryIngestResponse:
    return _persist_batch(
        payload,
        db=db,
        api_key=api_key,
        source=TelemetrySource.CUSTOM,
        correlation_id=correlation_id,
    )

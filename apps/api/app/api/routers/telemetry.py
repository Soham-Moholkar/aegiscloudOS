"""Telemetry ingestion endpoints."""

from __future__ import annotations

from datetime import UTC, datetime
from typing import Any

from fastapi import APIRouter, Depends, status
from services.audit.service import record_audit_event
from services.auth.models import ApiKey, ApiKeyKind
from services.telemetry.models import TelemetrySource
from services.telemetry.service import EventInput, ingest_events
from sqlalchemy.orm import Session

from app.api.dependencies import (
    assert_api_key_context_access,
    get_correlation_id,
    get_db,
    require_api_key,
)
from app.api.schemas import OTLPTraceIngestRequest, TelemetryBatchRequest, TelemetryIngestResponse

router = APIRouter(prefix="/telemetry", tags=["telemetry"])


OTLP_SPAN_KIND_LABELS = {
    0: "unspecified",
    1: "internal",
    2: "server",
    3: "client",
    4: "producer",
    5: "consumer",
}


def _as_mapping(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _as_list(value: Any) -> list[Any]:
    return value if isinstance(value, list) else []


def _get_any(mapping: dict[str, Any], *keys: str) -> Any:
    for key in keys:
        if key in mapping:
            return mapping[key]
    return None


def _otlp_value(value: Any) -> Any:
    value_mapping = _as_mapping(value)
    if "stringValue" in value_mapping:
        return value_mapping["stringValue"]
    if "boolValue" in value_mapping:
        return value_mapping["boolValue"]
    if "intValue" in value_mapping:
        return int(value_mapping["intValue"])
    if "doubleValue" in value_mapping:
        return float(value_mapping["doubleValue"])
    if "arrayValue" in value_mapping:
        return [
            _otlp_value(item)
            for item in _as_list(_as_mapping(value_mapping["arrayValue"]).get("values"))
        ]
    if "kvlistValue" in value_mapping:
        return _otlp_attributes(_as_mapping(value_mapping["kvlistValue"]).get("values"))
    if "bytesValue" in value_mapping:
        return value_mapping["bytesValue"]
    return value


def _otlp_attributes(attributes: Any) -> dict[str, Any]:
    decoded: dict[str, Any] = {}
    for item in _as_list(attributes):
        item_mapping = _as_mapping(item)
        key = item_mapping.get("key")
        if not isinstance(key, str) or not key:
            continue
        decoded[key] = _otlp_value(item_mapping.get("value"))
    return decoded


def _unix_nano_to_datetime(value: Any) -> datetime:
    try:
        nanos = int(value)
    except (TypeError, ValueError):
        return datetime.now(UTC)
    return datetime.fromtimestamp(nanos / 1_000_000_000, UTC)


def _duration_ms(start_value: Any, end_value: Any) -> float | None:
    try:
        start = int(start_value)
        end = int(end_value)
    except (TypeError, ValueError):
        return None
    if end < start:
        return None
    return round((end - start) / 1_000_000, 3)


def _otlp_event_name(span_name: Any) -> str:
    name = span_name if isinstance(span_name, str) and span_name else "unnamed"
    event_name = f"otel.span.{name}"
    return event_name[:120]


def _otlp_spans_to_events(payload: OTLPTraceIngestRequest) -> list[EventInput]:
    events: list[EventInput] = []
    for resource_span_value in payload.resource_spans:
        resource_span = _as_mapping(resource_span_value)
        resource = _as_mapping(resource_span.get("resource"))
        resource_attributes = _otlp_attributes(resource.get("attributes"))
        resource_schema_url = _get_any(resource_span, "schemaUrl", "schema_url")
        scope_spans = _as_list(
            _get_any(resource_span, "scopeSpans", "scope_spans", "instrumentationLibrarySpans")
        )

        for scope_span_value in scope_spans:
            scope_span = _as_mapping(scope_span_value)
            scope = _as_mapping(_get_any(scope_span, "scope", "instrumentationLibrary"))
            scope_attributes = _otlp_attributes(scope.get("attributes"))
            scope_metadata = {
                "name": scope.get("name"),
                "version": scope.get("version"),
                "attributes": scope_attributes,
                "schema_url": _get_any(scope_span, "schemaUrl", "schema_url"),
            }

            for span_value in _as_list(scope_span.get("spans")):
                span = _as_mapping(span_value)
                attributes = _otlp_attributes(span.get("attributes"))
                trace_id = span.get("traceId")
                span_id = span.get("spanId")
                parent_span_id = span.get("parentSpanId")
                start_time = _get_any(span, "startTimeUnixNano", "start_time_unix_nano")
                end_time = _get_any(span, "endTimeUnixNano", "end_time_unix_nano")
                span_kind = span.get("kind")
                status_payload = _as_mapping(span.get("status"))

                events.append(
                    EventInput(
                        event_name=_otlp_event_name(span.get("name")),
                        occurred_at=_unix_nano_to_datetime(start_time),
                        correlation_id=trace_id if isinstance(trace_id, str) else None,
                        request_id=span_id if isinstance(span_id, str) else None,
                        session_id=attributes.get("session.id")
                        if isinstance(attributes.get("session.id"), str)
                        else attributes.get("session_id")
                        if isinstance(attributes.get("session_id"), str)
                        else None,
                        properties={
                            "otel": {
                                "signal": "trace",
                                "trace_id": trace_id,
                                "span_id": span_id,
                                "parent_span_id": parent_span_id,
                                "span_name": span.get("name"),
                                "span_kind": OTLP_SPAN_KIND_LABELS.get(span_kind, span_kind),
                                "start_time_unix_nano": start_time,
                                "end_time_unix_nano": end_time,
                                "duration_ms": _duration_ms(start_time, end_time),
                                "resource": resource_attributes,
                                "resource_schema_url": resource_schema_url,
                                "scope": scope_metadata,
                                "attributes": attributes,
                                "status": {
                                    "code": status_payload.get("code"),
                                    "message": status_payload.get("message"),
                                },
                                "events_count": len(_as_list(span.get("events"))),
                                "links_count": len(_as_list(span.get("links"))),
                            }
                        },
                    )
                )
    return events


def _persist_batch(
    payload: TelemetryBatchRequest,
    *,
    db: Session,
    api_key: ApiKey,
    source: TelemetrySource,
    correlation_id: str,
) -> TelemetryIngestResponse:
    required_scope = "ingest:web" if source is TelemetrySource.WEB else "ingest:server"
    assert_api_key_context_access(
        api_key,
        tenant_id=payload.tenant_id,
        workspace_id=payload.workspace_id,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        required_scope=required_scope,
    )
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


@router.post(
    "/otlp/traces",
    response_model=TelemetryIngestResponse,
    status_code=status.HTTP_202_ACCEPTED,
)
def ingest_otlp_traces(
    payload: OTLPTraceIngestRequest,
    db: Session = Depends(get_db),
    api_key: ApiKey = Depends(require_api_key(ApiKeyKind.SECRET)),
    correlation_id: str = Depends(get_correlation_id),
) -> TelemetryIngestResponse:
    assert_api_key_context_access(
        api_key,
        project_id=api_key.project_id,
        required_scope="ingest:server",
    )
    events = _otlp_spans_to_events(payload)
    records = ingest_events(
        db,
        tenant_id=api_key.tenant_id,
        workspace_id=api_key.workspace_id,
        project_id=api_key.project_id,
        environment_id=api_key.environment_id,
        api_key=api_key,
        source=TelemetrySource.SERVER,
        request_correlation_id=correlation_id,
        events=events,
    )
    record_audit_event(
        db,
        actor_type="api_key",
        actor_id=api_key.id,
        action="telemetry.ingest.otlp.traces",
        target_type="project",
        target_id=api_key.project_id,
        correlation_id=correlation_id,
        tenant_id=api_key.tenant_id,
        workspace_id=api_key.workspace_id,
        project_id=api_key.project_id,
        environment_id=api_key.environment_id,
        summary=f"Ingested {len(records)} OpenTelemetry spans.",
        payload={
            "accepted": len(records),
            "event_names": [record.event_name for record in records],
        },
    )
    db.commit()
    return TelemetryIngestResponse(
        accepted=len(records),
        source=TelemetrySource.SERVER,
        project_id=api_key.project_id,
    )

"""HTTP client for posting telemetry and metrics to AegisCloud."""

from __future__ import annotations

import json
from collections.abc import Iterable
from datetime import UTC, datetime
from typing import Literal
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .types import EventSubmission, IngestResponse, MetricSubmission


class AegisClientError(RuntimeError):
    """Raised when the AegisCloud API returns an error."""


class AegisClient:
    def __init__(
        self,
        *,
        secret_key: str,
        tenant_id: str,
        workspace_id: str,
        project_id: str,
        environment_id: str | None = None,
        base_url: str = "http://127.0.0.1:8100",
        timeout: float = 10.0,
    ) -> None:
        self.secret_key = secret_key
        self.tenant_id = tenant_id
        self.workspace_id = workspace_id
        self.project_id = project_id
        self.environment_id = environment_id
        self.base_url = base_url.rstrip("/")
        self.timeout = timeout

    def submit_event(
        self,
        event: EventSubmission,
        *,
        source: Literal["server", "custom"] = "server",
    ) -> IngestResponse:
        return self.submit_events([event], source=source)

    def submit_events(
        self,
        events: Iterable[EventSubmission],
        *,
        source: Literal["server", "custom"] = "server",
    ) -> IngestResponse:
        event_list = list(events)
        if not event_list:
            raise ValueError("At least one event is required.")

        payload = {
            "tenant_id": self.tenant_id,
            "workspace_id": self.workspace_id,
            "project_id": self.project_id,
            "environment_id": self.environment_id,
            "events": [self._serialize_event(event) for event in event_list],
        }
        endpoint = "/api/v1/telemetry/custom" if source == "custom" else "/api/v1/telemetry/server"
        return self._post(endpoint, payload)

    def submit_metric(self, metric: MetricSubmission) -> IngestResponse:
        event = EventSubmission(
            event_name="metric.recorded",
            properties={
                "metricName": metric.metric_name,
                "value": metric.value,
                "unit": metric.unit,
                **metric.metadata,
            },
            occurred_at=metric.occurred_at,
            correlation_id=metric.correlation_id,
            request_id=metric.request_id,
            session_id=metric.session_id,
        )
        return self.submit_event(event)

    def _serialize_event(self, event: EventSubmission) -> dict[str, object]:
        return {
            "event_name": event.event_name,
            "occurred_at": self._serialize_timestamp(event.occurred_at),
            "properties": event.properties,
            "correlation_id": event.correlation_id,
            "request_id": event.request_id,
            "session_id": event.session_id,
        }

    def _serialize_timestamp(self, value: datetime | str | None) -> str:
        if value is None:
            return datetime.now(UTC).isoformat()
        if isinstance(value, datetime):
            if value.tzinfo is None:
                return value.replace(tzinfo=UTC).isoformat()
            return value.astimezone(UTC).isoformat()
        return value

    def _post(self, endpoint: str, payload: dict[str, object]) -> IngestResponse:
        request = Request(
            url=f"{self.base_url}{endpoint}",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "X-Aegis-Key": self.secret_key,
            },
            method="POST",
        )

        try:
            with urlopen(request, timeout=self.timeout) as response:
                raw = json.loads(response.read().decode("utf-8"))
        except HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            raise AegisClientError(
                f"AegisCloud API returned {exc.code}: {detail or exc.reason}",
            ) from exc
        except URLError as exc:
            raise AegisClientError(f"Failed to reach AegisCloud API: {exc.reason}") from exc

        return IngestResponse(
            accepted=int(raw["accepted"]),
            source=raw["source"],
            project_id=raw["project_id"],
        )

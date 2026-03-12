"""HTTP client for posting telemetry and metrics to AegisCloud."""

from __future__ import annotations

import json
import random
import time
from collections.abc import Callable, Iterable, Mapping
from datetime import UTC, datetime
from typing import Literal, Protocol
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from .types import EventSubmission, IngestResponse, MetricSubmission

_RETRYABLE_HTTP_STATUSES = {408, 425, 429, 500, 502, 503, 504}


class _ResponseLike(Protocol):
    def read(self) -> bytes: ...

    def __enter__(self) -> _ResponseLike: ...

    def __exit__(self, exc_type, exc, tb) -> None: ...


TransportCallable = Callable[[Request, float], _ResponseLike]


class AegisClientError(RuntimeError):
    """Raised when the AegisCloud API returns an error."""


class RetryableAegisClientError(AegisClientError):
    """Raised for retryable transport or server-side failures."""


class AegisApiError(AegisClientError):
    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(f"AegisCloud API returned {status_code}: {message}")
        self.status_code = status_code


class RetryableAegisApiError(RetryableAegisClientError):
    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(f"Retryable AegisCloud API error {status_code}: {message}")
        self.status_code = status_code


class AegisTransportError(RetryableAegisClientError):
    """Raised when the transport layer fails before a valid response is returned."""


class AegisResponseError(AegisClientError):
    """Raised when the API returns malformed or incomplete data."""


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
        max_batch_size: int = 100,
        max_retries: int = 2,
        retry_delay: float = 0.25,
        max_retry_delay: float = 5.0,
        retry_jitter_ratio: float = 0.1,
        default_headers: Mapping[str, str] | None = None,
        transport: TransportCallable | None = None,
    ) -> None:
        self.secret_key = self._require_text(secret_key, field_name="secret_key")
        self.tenant_id = self._require_text(tenant_id, field_name="tenant_id")
        self.workspace_id = self._require_text(workspace_id, field_name="workspace_id")
        self.project_id = self._require_text(project_id, field_name="project_id")
        self.environment_id = environment_id.strip() if environment_id and environment_id.strip() else None
        self.base_url = self._normalize_base_url(base_url)
        self.timeout = self._require_positive_number(timeout, field_name="timeout")
        self.max_batch_size = self._require_positive_int(max_batch_size, field_name="max_batch_size")
        self.max_retries = self._require_non_negative_int(max_retries, field_name="max_retries")
        self.retry_delay = self._require_non_negative_number(retry_delay, field_name="retry_delay")
        self.max_retry_delay = self._require_positive_number(
            max_retry_delay,
            field_name="max_retry_delay",
        )
        self.retry_jitter_ratio = self._require_ratio(
            retry_jitter_ratio,
            field_name="retry_jitter_ratio",
        )
        self.default_headers = dict(default_headers or {})
        self._transport = transport or urlopen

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

        endpoint = "/api/v1/telemetry/custom" if source == "custom" else "/api/v1/telemetry/server"
        total_accepted = 0

        for batch in self._chunk_events(event_list):
            payload = {
                "tenant_id": self.tenant_id,
                "workspace_id": self.workspace_id,
                "project_id": self.project_id,
                "environment_id": self.environment_id,
                "events": [self._serialize_event(event) for event in batch],
            }
            response = self._post_with_retry(endpoint, payload)
            total_accepted += response.accepted

        return IngestResponse(
            accepted=total_accepted,
            source=source,
            project_id=self.project_id,
        )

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

    def submit_metrics(self, metrics: Iterable[MetricSubmission]) -> IngestResponse:
        return self.submit_events(
            (
                EventSubmission(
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
                for metric in metrics
            ),
        )

    def _serialize_event(self, event: EventSubmission) -> dict[str, object]:
        if not event.event_name.strip():
            raise ValueError("event_name must not be empty.")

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
        if not value.strip():
            raise ValueError("Timestamp strings must not be empty.")
        return value

    def _post_with_retry(self, endpoint: str, payload: dict[str, object]) -> IngestResponse:
        attempt = 0
        while True:
            try:
                return self._post(endpoint, payload)
            except RetryableAegisClientError:
                if attempt >= self.max_retries:
                    raise
            attempt += 1
            time.sleep(self._compute_retry_delay(attempt))

    def _post(self, endpoint: str, payload: dict[str, object]) -> IngestResponse:
        request = Request(
            url=f"{self.base_url}{endpoint}",
            data=json.dumps(payload).encode("utf-8"),
            headers=self._build_headers(),
            method="POST",
        )

        try:
            with self._transport(request, self.timeout) as response:
                raw_payload = response.read().decode("utf-8")
        except HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            message = detail or exc.reason
            if exc.code in _RETRYABLE_HTTP_STATUSES:
                raise RetryableAegisApiError(exc.code, message) from exc
            raise AegisApiError(exc.code, message) from exc
        except TimeoutError as exc:
            raise AegisTransportError("AegisCloud transport timed out.") from exc
        except URLError as exc:
            raise AegisTransportError(f"AegisCloud transport failed: {exc.reason}") from exc

        try:
            raw = json.loads(raw_payload)
        except json.JSONDecodeError as exc:
            raise AegisResponseError("AegisCloud API returned invalid JSON.") from exc

        if not isinstance(raw, dict):
            raise AegisResponseError("AegisCloud API returned a non-object JSON payload.")
        if "accepted" not in raw or "source" not in raw or "project_id" not in raw:
            raise AegisResponseError("AegisCloud API response was missing required fields.")

        return IngestResponse(
            accepted=int(raw["accepted"]),
            source=str(raw["source"]),
            project_id=str(raw["project_id"]),
        )

    def _build_headers(self) -> dict[str, str]:
        return {
            "Content-Type": "application/json",
            "X-Aegis-Key": self.secret_key,
            **self.default_headers,
        }

    def _chunk_events(self, events: list[EventSubmission]) -> Iterable[list[EventSubmission]]:
        for index in range(0, len(events), self.max_batch_size):
            yield events[index : index + self.max_batch_size]

    def _compute_retry_delay(self, attempt: int) -> float:
        base_delay = min(self.retry_delay * (2 ** (attempt - 1)), self.max_retry_delay)
        jitter = base_delay * self.retry_jitter_ratio * random.random()
        return base_delay + jitter

    @staticmethod
    def _normalize_base_url(base_url: str) -> str:
        normalized = base_url.strip().rstrip("/")
        if not normalized:
            raise ValueError("base_url must not be empty.")
        return normalized

    @staticmethod
    def _require_text(value: str, *, field_name: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError(f"{field_name} must not be empty.")
        return normalized

    @staticmethod
    def _require_positive_int(value: int, *, field_name: str) -> int:
        if value < 1:
            raise ValueError(f"{field_name} must be greater than zero.")
        return value

    @staticmethod
    def _require_non_negative_int(value: int, *, field_name: str) -> int:
        if value < 0:
            raise ValueError(f"{field_name} must not be negative.")
        return value

    @staticmethod
    def _require_positive_number(value: float, *, field_name: str) -> float:
        if value <= 0:
            raise ValueError(f"{field_name} must be greater than zero.")
        return value

    @staticmethod
    def _require_non_negative_number(value: float, *, field_name: str) -> float:
        if value < 0:
            raise ValueError(f"{field_name} must not be negative.")
        return value

    @staticmethod
    def _require_ratio(value: float, *, field_name: str) -> float:
        if value < 0 or value > 1:
            raise ValueError(f"{field_name} must be between 0 and 1.")
        return value

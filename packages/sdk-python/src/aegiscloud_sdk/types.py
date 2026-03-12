"""Public Python SDK types."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Literal

JsonObject = dict[str, Any]
TelemetrySource = Literal["web", "server", "custom"]


@dataclass(slots=True)
class EventSubmission:
    event_name: str
    properties: JsonObject = field(default_factory=dict)
    occurred_at: datetime | str | None = None
    correlation_id: str | None = None
    request_id: str | None = None
    session_id: str | None = None


@dataclass(slots=True)
class MetricSubmission:
    metric_name: str
    value: float
    unit: str = "count"
    metadata: JsonObject = field(default_factory=dict)
    occurred_at: datetime | str | None = None
    correlation_id: str | None = None
    request_id: str | None = None
    session_id: str | None = None


@dataclass(slots=True)
class IngestResponse:
    accepted: int
    source: TelemetrySource
    project_id: str

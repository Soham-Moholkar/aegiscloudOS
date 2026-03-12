from __future__ import annotations

import io
import json
from urllib.error import HTTPError

import pytest

from aegiscloud_sdk import (
    AegisClient,
    AegisClientError,
    AegisResponseError,
    EventSubmission,
    MetricSubmission,
    RetryableAegisApiError,
)


class _FakeResponse:
    def __init__(self, payload: dict[str, object]) -> None:
        self._payload = payload

    def read(self) -> bytes:
        return json.dumps(self._payload).encode("utf-8")

    def __enter__(self) -> _FakeResponse:
        return self

    def __exit__(self, exc_type, exc, tb) -> None:
        return None


def test_submit_event_posts_server_payload(monkeypatch) -> None:
    captured: dict[str, object] = {}

    def fake_urlopen(request, timeout: float):
        captured["url"] = request.full_url
        captured["headers"] = dict(request.header_items())
        captured["timeout"] = timeout
        captured["body"] = json.loads(request.data.decode("utf-8"))
        return _FakeResponse(
            {
                "accepted": 1,
                "source": "server",
                "project_id": "proj_live",
            }
        )

    monkeypatch.setattr("aegiscloud_sdk.client.urlopen", fake_urlopen)

    client = AegisClient(
        secret_key="secret_test_key",
        tenant_id="tenant_live",
        workspace_id="workspace_live",
        project_id="proj_live",
        environment_id="env_prod",
        base_url="http://localhost:8100",
    )

    result = client.submit_event(
        EventSubmission(
            event_name="deploy.completed",
            properties={"release": "2026.03.11"},
            correlation_id="corr_python_sdk",
        )
    )

    assert result.accepted == 1
    assert result.source == "server"
    assert captured["url"] == "http://localhost:8100/api/v1/telemetry/server"
    assert captured["headers"]["X-aegis-key"] == "secret_test_key"
    assert captured["body"]["project_id"] == "proj_live"
    assert captured["body"]["events"][0]["event_name"] == "deploy.completed"
    assert captured["body"]["events"][0]["correlation_id"] == "corr_python_sdk"


def test_submit_metric_wraps_metric_as_event(monkeypatch) -> None:
    captured: dict[str, object] = {}

    def fake_urlopen(request, timeout: float):
        captured["body"] = json.loads(request.data.decode("utf-8"))
        return _FakeResponse(
            {
                "accepted": 1,
                "source": "server",
                "project_id": "proj_live",
            }
        )

    monkeypatch.setattr("aegiscloud_sdk.client.urlopen", fake_urlopen)

    client = AegisClient(
        secret_key="secret_test_key",
        tenant_id="tenant_live",
        workspace_id="workspace_live",
        project_id="proj_live",
    )

    client.submit_metric(
        MetricSubmission(
            metric_name="cache.hit_rate",
            value=0.98,
            unit="ratio",
            metadata={"service": "ranking-api"},
        )
    )

    event = captured["body"]["events"][0]
    assert event["event_name"] == "metric.recorded"
    assert event["properties"]["metricName"] == "cache.hit_rate"
    assert event["properties"]["value"] == 0.98
    assert event["properties"]["service"] == "ranking-api"


def test_submit_events_batches_large_payloads(monkeypatch) -> None:
    captured_bodies: list[dict[str, object]] = []

    def fake_urlopen(request, timeout: float):
        captured_bodies.append(json.loads(request.data.decode("utf-8")))
        return _FakeResponse(
            {
                "accepted": len(captured_bodies[-1]["events"]),
                "source": "server",
                "project_id": "proj_live",
            }
        )

    monkeypatch.setattr("aegiscloud_sdk.client.urlopen", fake_urlopen)

    client = AegisClient(
        secret_key="secret_test_key",
        tenant_id="tenant_live",
        workspace_id="workspace_live",
        project_id="proj_live",
        max_batch_size=2,
    )

    response = client.submit_events(
        [
            EventSubmission(event_name="event.one"),
            EventSubmission(event_name="event.two"),
            EventSubmission(event_name="event.three"),
        ]
    )

    assert response.accepted == 3
    assert len(captured_bodies) == 2
    assert [event["event_name"] for event in captured_bodies[0]["events"]] == [
        "event.one",
        "event.two",
    ]
    assert [event["event_name"] for event in captured_bodies[1]["events"]] == ["event.three"]


def test_submit_event_retries_retryable_http_failures(monkeypatch) -> None:
    attempts = 0

    def fake_urlopen(request, timeout: float):
        nonlocal attempts
        attempts += 1
        if attempts == 1:
            raise HTTPError(
                url=request.full_url,
                code=503,
                msg="Service Unavailable",
                hdrs=None,
                fp=io.BytesIO(b"retry later"),
            )
        return _FakeResponse(
            {
                "accepted": 1,
                "source": "server",
                "project_id": "proj_live",
            }
        )

    monkeypatch.setattr("aegiscloud_sdk.client.urlopen", fake_urlopen)

    client = AegisClient(
        secret_key="secret_test_key",
        tenant_id="tenant_live",
        workspace_id="workspace_live",
        project_id="proj_live",
        max_retries=1,
        retry_delay=0,
    )

    response = client.submit_event(EventSubmission(event_name="deploy.completed"))

    assert response.accepted == 1
    assert attempts == 2


def test_invalid_client_config_is_rejected() -> None:
    with pytest.raises(ValueError, match="secret_key"):
        AegisClient(
            secret_key=" ",
            tenant_id="tenant_live",
            workspace_id="workspace_live",
            project_id="proj_live",
        )


def test_invalid_json_response_raises_client_error(monkeypatch) -> None:
    class _InvalidJsonResponse:
        def read(self) -> bytes:
            return b"not-json"

        def __enter__(self) -> _InvalidJsonResponse:
            return self

        def __exit__(self, exc_type, exc, tb) -> None:
            return None

    def fake_urlopen(request, timeout: float):
        return _InvalidJsonResponse()

    monkeypatch.setattr("aegiscloud_sdk.client.urlopen", fake_urlopen)

    client = AegisClient(
        secret_key="secret_test_key",
        tenant_id="tenant_live",
        workspace_id="workspace_live",
        project_id="proj_live",
    )

    with pytest.raises(AegisClientError, match="invalid JSON"):
        client.submit_event(EventSubmission(event_name="deploy.completed"))


def test_injected_transport_is_used() -> None:
    captured: dict[str, object] = {}

    def transport(request, timeout: float):
        captured["url"] = request.full_url
        captured["timeout"] = timeout
        captured["body"] = json.loads(request.data.decode("utf-8"))
        return _FakeResponse(
            {
                "accepted": 1,
                "source": "server",
                "project_id": "proj_live",
            }
        )

    client = AegisClient(
        secret_key="secret_test_key",
        tenant_id="tenant_live",
        workspace_id="workspace_live",
        project_id="proj_live",
        transport=transport,
    )

    client.submit_event(EventSubmission(event_name="transport.injected"))

    assert captured["url"] == "http://127.0.0.1:8100/api/v1/telemetry/server"
    assert captured["body"]["events"][0]["event_name"] == "transport.injected"


def test_retryable_api_error_type_is_exposed(monkeypatch) -> None:
    def fake_urlopen(request, timeout: float):
        raise HTTPError(
            url=request.full_url,
            code=503,
            msg="Service Unavailable",
            hdrs=None,
            fp=io.BytesIO(b"retry later"),
        )

    monkeypatch.setattr("aegiscloud_sdk.client.urlopen", fake_urlopen)

    client = AegisClient(
        secret_key="secret_test_key",
        tenant_id="tenant_live",
        workspace_id="workspace_live",
        project_id="proj_live",
        max_retries=0,
    )

    with pytest.raises(RetryableAegisApiError):
        client.submit_event(EventSubmission(event_name="deploy.completed"))


def test_non_object_json_response_raises_response_error(monkeypatch) -> None:
    class _StringJsonResponse:
        def read(self) -> bytes:
            return b'"still-json"'

        def __enter__(self) -> _StringJsonResponse:
            return self

        def __exit__(self, exc_type, exc, tb) -> None:
            return None

    def fake_urlopen(request, timeout: float):
        return _StringJsonResponse()

    monkeypatch.setattr("aegiscloud_sdk.client.urlopen", fake_urlopen)

    client = AegisClient(
        secret_key="secret_test_key",
        tenant_id="tenant_live",
        workspace_id="workspace_live",
        project_id="proj_live",
    )

    with pytest.raises(AegisResponseError, match="non-object"):
        client.submit_event(EventSubmission(event_name="deploy.completed"))

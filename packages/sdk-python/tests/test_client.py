from __future__ import annotations

import json

from aegiscloud_sdk import AegisClient, EventSubmission, MetricSubmission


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

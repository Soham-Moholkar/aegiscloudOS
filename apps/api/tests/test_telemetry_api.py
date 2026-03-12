from __future__ import annotations

from datetime import UTC, datetime

from fastapi.testclient import TestClient


def _bootstrap_project(
    client: TestClient, setup_headers: dict[str, str]
) -> tuple[dict[str, str], str, str]:
    bootstrap = client.post(
        "/api/v1/foundation/bootstrap",
        headers=setup_headers,
        json={
            "tenant_name": "Telemetry Works",
            "workspace_name": "Growth",
            "project_name": "Signals API",
            "environment_name": "Production",
            "ownership_mode": "mode_a",
            "provider": "aws",
            "region": "us-east-1",
        },
    ).json()
    session = client.post(
        "/api/v1/auth/sessions",
        headers=setup_headers,
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "subject_id": "usr_obs_admin",
            "scopes": ["admin:keys"],
        },
    ).json()
    publishable = client.post(
        "/api/v1/auth/api-keys",
        headers={"X-Session-Token": session["session_token"]},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "key_kind": "publishable",
            "label": "Web SDK",
            "scopes": ["ingest:web"],
        },
    ).json()
    secret = client.post(
        "/api/v1/auth/api-keys",
        headers={"X-Session-Token": session["session_token"]},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "key_kind": "secret",
            "label": "Server SDK",
            "scopes": ["ingest:server", "metrics:write"],
        },
    ).json()
    return bootstrap, publishable["raw_key"], secret["raw_key"]


def test_telemetry_ingest_and_dashboard_queries_work(
    client: TestClient,
    setup_headers: dict[str, str],
) -> None:
    bootstrap, publishable_key, secret_key = _bootstrap_project(client, setup_headers)
    now = datetime.now(UTC).isoformat()

    web_ingest = client.post(
        "/api/v1/telemetry/web",
        headers={"X-Aegis-Key": publishable_key, "X-Correlation-ID": "corr_web_batch"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "events": [
                {
                    "event_name": "page_view",
                    "occurred_at": now,
                    "session_id": "sess_123",
                    "properties": {"path": "/pricing"},
                }
            ],
        },
    )
    assert web_ingest.status_code == 202

    server_ingest = client.post(
        "/api/v1/telemetry/server",
        headers={"X-Aegis-Key": secret_key, "X-Correlation-ID": "corr_server_batch"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "events": [
                {
                    "event_name": "api_latency",
                    "occurred_at": now,
                    "request_id": "req_123",
                    "properties": {"latency_ms": 128},
                }
            ],
        },
    )
    assert server_ingest.status_code == 202

    custom_ingest = client.post(
        "/api/v1/telemetry/custom",
        headers={"X-Aegis-Key": secret_key, "X-Correlation-ID": "corr_custom_batch"},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "events": [
                {
                    "event_name": "ranking_conversion",
                    "occurred_at": now,
                    "properties": {"conversion_value": 42},
                }
            ],
        },
    )
    assert custom_ingest.status_code == 202

    rejected = client.post(
        "/api/v1/telemetry/server",
        headers={"X-Aegis-Key": publishable_key},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "events": [{"event_name": "bad_call", "occurred_at": now, "properties": {}}],
        },
    )
    assert rejected.status_code == 401

    overview = client.get(
        "/api/v1/dashboard/overview",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": bootstrap["project_id"]},
    )
    assert overview.status_code == 200
    assert overview.json() == {
        "project_id": bootstrap["project_id"],
        "total_events": 3,
        "web_events": 1,
        "server_events": 1,
        "custom_events": 1,
        "recent_event_names": ["ranking_conversion", "api_latency", "page_view"],
    }

    events = client.get(
        "/api/v1/dashboard/events",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": bootstrap["project_id"], "limit": 2},
    )
    assert events.status_code == 200
    payload = events.json()
    assert len(payload) == 2
    assert payload[0]["event_name"] == "ranking_conversion"

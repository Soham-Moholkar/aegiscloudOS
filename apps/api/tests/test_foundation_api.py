from __future__ import annotations

from fastapi.testclient import TestClient
from services.audit.models import AuditEvent
from services.auth.models import ApiKey, ApiKeyKind
from sqlalchemy import select
from sqlalchemy.orm import Session


def test_foundation_bootstrap_sessions_and_api_keys_work(
    client: TestClient,
    db_session: Session,
    setup_headers: dict[str, str],
) -> None:
    bootstrap_response = client.post(
        "/api/v1/foundation/bootstrap",
        headers={**setup_headers, "X-Correlation-ID": "corr_bootstrap"},
        json={
            "tenant_name": "Northwind Labs",
            "workspace_name": "Platform",
            "project_name": "Merchant Graph",
            "environment_name": "Production",
            "ownership_mode": "mode_b",
            "provider": "aws",
            "region": "ap-south-1",
        },
    )
    assert bootstrap_response.status_code == 201
    bootstrap_payload = bootstrap_response.json()

    session_response = client.post(
        "/api/v1/auth/sessions",
        headers={**setup_headers, "X-Correlation-ID": "corr_session"},
        json={
            "tenant_id": bootstrap_payload["tenant_id"],
            "workspace_id": bootstrap_payload["workspace_id"],
            "project_id": bootstrap_payload["project_id"],
            "environment_id": bootstrap_payload["environment_id"],
            "subject_id": "usr_control_plane_admin",
            "subject_email": "admin@northwind.example",
            "scopes": ["admin:keys"],
        },
    )
    assert session_response.status_code == 201
    session_payload = session_response.json()
    assert session_payload["session_token"].startswith("agsess_")

    publishable_key_response = client.post(
        "/api/v1/auth/api-keys",
        headers={
            "X-Correlation-ID": "corr_publishable_key",
            "X-Session-Token": session_payload["session_token"],
        },
        json={
            "tenant_id": bootstrap_payload["tenant_id"],
            "workspace_id": bootstrap_payload["workspace_id"],
            "project_id": bootstrap_payload["project_id"],
            "environment_id": bootstrap_payload["environment_id"],
            "key_kind": "publishable",
            "label": "Web Collector",
            "scopes": ["ingest:web"],
        },
    )
    assert publishable_key_response.status_code == 201
    publishable_payload = publishable_key_response.json()
    assert publishable_payload["raw_key"].startswith("agp_live_")
    assert publishable_payload["key_kind"] == "publishable"

    secret_key_response = client.post(
        "/api/v1/auth/api-keys",
        headers={
            "X-Correlation-ID": "corr_secret_key",
            "X-Session-Token": session_payload["session_token"],
        },
        json={
            "tenant_id": bootstrap_payload["tenant_id"],
            "workspace_id": bootstrap_payload["workspace_id"],
            "project_id": bootstrap_payload["project_id"],
            "environment_id": bootstrap_payload["environment_id"],
            "key_kind": "secret",
            "label": "Server Collector",
            "scopes": ["ingest:server", "metrics:write"],
        },
    )
    assert secret_key_response.status_code == 201
    secret_payload = secret_key_response.json()
    assert secret_payload["raw_key"].startswith("ags_live_")
    assert secret_payload["key_kind"] == "secret"

    issued_keys = db_session.scalars(select(ApiKey).order_by(ApiKey.created_at.asc())).all()
    assert [key.key_kind for key in issued_keys] == [ApiKeyKind.PUBLISHABLE, ApiKeyKind.SECRET]

    audit_actions = db_session.scalars(
        select(AuditEvent.action).order_by(AuditEvent.created_at.asc())
    ).all()
    assert audit_actions == [
        "foundation.bootstrap",
        "auth.session.created",
        "auth.api_key.created",
        "auth.api_key.created",
    ]

from __future__ import annotations

from fastapi.testclient import TestClient
from services.audit.models import AuditEvent
from sqlalchemy import select
from sqlalchemy.orm import Session


def test_portal_login_and_pages_work(client: TestClient, db_session: Session) -> None:
    login = client.post(
        "/api/v1/portal-auth/login",
        json={
            "email": "client@acme.demo",
            "password": "demo-client-123",
        },
    )
    assert login.status_code == 201
    payload = login.json()
    session_token = payload["session_token"]
    headers = {"X-Session-Token": session_token}

    me = client.get("/api/v1/portal-auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["user"]["name"] == "Nadia Rao"

    overview = client.get("/api/v1/portal/overview", headers=headers)
    assert overview.status_code == 200
    overview_payload = overview.json()
    assert overview_payload["title"] == "Overview"
    assert any(metric["label"] == "Performance" for metric in overview_payload["summary"])
    assert any(section["view"] == "chart" for section in overview_payload["sections"])

    integrations = client.get("/api/v1/portal/integrations", headers=headers)
    assert integrations.status_code == 200
    assert integrations.json()["summary"][0]["value"] == "6"

    communication = client.get("/api/v1/portal/communication", headers=headers)
    assert communication.status_code == 200
    communication_payload = communication.json()
    assert communication_payload["active_thread_id"] is not None

    thread = client.post(
        "/api/v1/portal/communication/threads",
        headers={**headers, "X-Correlation-ID": "corr_portal_thread"},
        json={
            "tenant_id": payload["current_context"]["tenant_id"],
            "workspace_id": payload["current_context"]["workspace_id"],
            "project_id": payload["current_context"]["project_id"],
            "environment_id": payload["current_context"]["environment_id"],
            "thread_type": "support",
            "title": "Portal API smoke thread",
            "summary": "Created during portal API test.",
            "tags": ["portal", "smoke"],
            "participants": ["Nadia Rao", "Marcus Hale"],
        },
    )
    assert thread.status_code == 201
    thread_payload = thread.json()

    message = client.post(
        f"/api/v1/portal/communication/threads/{thread_payload['id']}/messages",
        headers={**headers, "X-Correlation-ID": "corr_portal_message"},
        json={
            "actor_name": "Nadia Rao",
            "actor_role": "client",
            "body": "Please confirm the deployment risk posture.",
            "attachments": [{"name": "runbook", "url": "https://example.test/runbook"}],
        },
    )
    assert message.status_code == 201
    assert message.json()["title"] == "Nadia Rao"

    audit_export = client.get("/api/v1/portal/audit/export", headers=headers)
    assert audit_export.status_code == 200
    assert "title,subtitle,detail,status" in audit_export.text

    logout = client.post(
        "/api/v1/portal-auth/logout",
        headers={**headers, "X-Correlation-ID": "corr_portal_logout"},
    )
    assert logout.status_code == 200
    assert logout.json() == {"success": True}

    audit_actions = db_session.scalars(
        select(AuditEvent.action).order_by(AuditEvent.created_at.asc())
    ).all()
    assert "portal.login" in audit_actions
    assert "communication.thread.created" in audit_actions
    assert "communication.message.created" in audit_actions
    assert "portal.logout" in audit_actions

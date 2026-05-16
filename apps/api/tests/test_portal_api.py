from __future__ import annotations

from fastapi.testclient import TestClient
from services.audit.models import AuditEvent
from services.auth.service import verify_session_token
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.routers.portal_data import stream_portal_events
from app.core.config import get_settings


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
    me_payload = me.json()
    assert me_payload["user"]["name"] == "Nadia Rao"
    assert me_payload["user"]["user_id"] is not None
    assert me_payload["user"]["membership_role"] == "client_admin"
    assert "portal:read" in me_payload["user"]["permissions"]

    overview = client.get("/api/v1/portal/overview", headers=headers)
    assert overview.status_code == 200
    overview_payload = overview.json()
    assert overview_payload["title"] == "Overview"
    assert any(metric["label"] == "Performance" for metric in overview_payload["summary"])
    assert any(section["view"] == "chart" for section in overview_payload["sections"])

    integrations = client.get("/api/v1/portal/integrations", headers=headers)
    assert integrations.status_code == 200
    assert integrations.json()["summary"][0]["value"] == "6"

    database = client.get("/api/v1/portal/database", headers=headers)
    assert database.status_code == 200
    database_payload = database.json()
    assert database_payload["title"] == "Database"
    assert any(section["key"] == "database-entry-points" for section in database_payload["sections"])

    features = client.get("/api/v1/portal/features", headers=headers)
    assert features.status_code == 200
    features_payload = features.json()
    assert features_payload["supports_live_refresh"] is True
    assert features_payload["live_stream_path"] == "/api/v1/portal-data/stream"
    assert features_payload["feature_count"] >= 20
    database_feature = next(
        feature for feature in features_payload["features"] if feature["key"] == "database"
    )
    assert database_feature["backend_page_path"] == "/api/v1/portal/database"
    dashboards_feature = next(
        feature for feature in features_payload["features"] if feature["key"] == "dashboards"
    )
    assert any(
        mutation["path"] == "/api/v1/observe/dashboards/{dashboard_id}/widgets"
        for mutation in dashboards_feature["mutations"]
    )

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


def test_portal_data_surfaces_and_stream_work(client: TestClient, db_session: Session) -> None:
    login = client.post(
        "/api/v1/portal-auth/login",
        json={
            "email": "client@acme.demo",
            "password": "demo-client-123",
        },
    )
    assert login.status_code == 201
    session_token = login.json()["session_token"]
    headers = {"X-Session-Token": session_token}

    overview = client.get("/api/v1/portal-data/overview", headers=headers)
    assert overview.status_code == 200
    overview_payload = overview.json()
    assert overview_payload["section"] == "overview"
    assert overview_payload["summary"]
    assert overview_payload["charts"]

    integrations = client.get("/api/v1/portal-data/integrations", headers=headers)
    assert integrations.status_code == 200
    integrations_payload = integrations.json()
    assert integrations_payload["packages"]
    assert integrations_payload["packages"][0]["bundle_href"].startswith("/api/sdk-bundles/")

    database = client.get("/api/v1/portal-data/database", headers=headers)
    assert database.status_code == 200
    database_payload = database.json()
    assert database_payload["section"] == "database"
    assert database_payload["database"] is not None
    assert database_payload["database"]["tables"]

    communication = client.get("/api/v1/portal-data/communication", headers=headers)
    assert communication.status_code == 200
    communication_payload = communication.json()
    assert communication_payload["active_thread_id"] is not None
    assert any(table["key"] == "communication-threads" for table in communication_payload["tables"])

    auth_session = verify_session_token(
        db_session,
        raw_token=session_token,
        signing_secret=get_settings().api_secret,
    )
    assert auth_session is not None

    stream = stream_portal_events(
        auth_session=auth_session,
        correlation_id="corr_portal_stream",
    )
    assert stream.media_type == "text/event-stream"

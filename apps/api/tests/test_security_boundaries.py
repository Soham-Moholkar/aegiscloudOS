from __future__ import annotations

from fastapi.testclient import TestClient
from services.auth.models import AuthRole, WorkspaceMembership
from services.auth.service import verify_session_token
from sqlalchemy.orm import Session

from app.core.config import get_settings


def _demo_login(client: TestClient) -> dict[str, object]:
    response = client.post(
        "/api/v1/portal-auth/login",
        json={"email": "client@acme.demo", "password": "demo-client-123"},
    )
    assert response.status_code == 201
    return response.json()


def test_setup_endpoints_require_setup_token_when_setup_mode_is_enabled(client: TestClient) -> None:
    bootstrap = client.post(
        "/api/v1/foundation/bootstrap",
        json={
            "tenant_name": "Security Works",
            "workspace_name": "Ops",
            "project_name": "Setup Guard",
            "environment_name": "Production",
        },
    )
    assert bootstrap.status_code == 401

    session_issue = client.post(
        "/api/v1/auth/sessions",
        json={
            "tenant_id": "tenant_missing",
            "workspace_id": "workspace_missing",
            "project_id": "project_missing",
            "subject_id": "usr_missing",
            "scopes": [],
        },
    )
    assert session_issue.status_code == 401


def test_api_key_creation_requires_admin_keys_permission(
    client: TestClient,
    setup_headers: dict[str, str],
) -> None:
    bootstrap = client.post(
        "/api/v1/foundation/bootstrap",
        headers=setup_headers,
        json={
            "tenant_name": "Permission Works",
            "workspace_name": "Security",
            "project_name": "Least Privilege",
            "environment_name": "Production",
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
            "subject_id": "usr_read_only",
            "scopes": ["portal:read"],
        },
    ).json()

    response = client.post(
        "/api/v1/auth/api-keys",
        headers={"X-Session-Token": session["session_token"]},
        json={
            "tenant_id": bootstrap["tenant_id"],
            "workspace_id": bootstrap["workspace_id"],
            "project_id": bootstrap["project_id"],
            "environment_id": bootstrap["environment_id"],
            "key_kind": "secret",
            "label": "Denied key",
        },
    )
    assert response.status_code == 403


def test_portal_writes_reject_context_outside_membership(
    client: TestClient,
    setup_headers: dict[str, str],
) -> None:
    login_payload = _demo_login(client)
    session_token = login_payload["session_token"]

    foreign_context = client.post(
        "/api/v1/foundation/bootstrap",
        headers=setup_headers,
        json={
            "tenant_name": "Foreign Tenant",
            "workspace_name": "Foreign Workspace",
            "project_name": "Foreign Project",
            "environment_name": "Production",
        },
    ).json()

    response = client.post(
        "/api/v1/portal/communication/threads",
        headers={"X-Session-Token": session_token},
        json={
            "tenant_id": foreign_context["tenant_id"],
            "workspace_id": foreign_context["workspace_id"],
            "project_id": foreign_context["project_id"],
            "environment_id": foreign_context["environment_id"],
            "thread_type": "support",
            "title": "Foreign thread",
            "summary": "Attempting to escape the demo tenant.",
        },
    )
    assert response.status_code == 403


def test_session_authenticated_writes_reject_foreign_project_context(
    client: TestClient,
    setup_headers: dict[str, str],
) -> None:
    owned = client.post(
        "/api/v1/foundation/bootstrap",
        headers=setup_headers,
        json={
            "tenant_name": "Owned Tenant",
            "workspace_name": "Owned Workspace",
            "project_name": "Owned Project",
            "environment_name": "Production",
        },
    ).json()
    foreign = client.post(
        "/api/v1/foundation/bootstrap",
        headers=setup_headers,
        json={
            "tenant_name": "Foreign Billing Tenant",
            "workspace_name": "Foreign Billing Workspace",
            "project_name": "Foreign Billing Project",
            "environment_name": "Production",
        },
    ).json()
    session = client.post(
        "/api/v1/auth/sessions",
        headers=setup_headers,
        json={
            "tenant_id": owned["tenant_id"],
            "workspace_id": owned["workspace_id"],
            "project_id": owned["project_id"],
            "environment_id": owned["environment_id"],
            "subject_id": "usr_billing_writer",
            "scopes": ["billing:write"],
        },
    ).json()

    response = client.post(
        "/api/v1/billing/cost-records",
        headers={"X-Session-Token": session["session_token"]},
        json={
            "tenant_id": foreign["tenant_id"],
            "workspace_id": foreign["workspace_id"],
            "project_id": foreign["project_id"],
            "environment_id": foreign["environment_id"],
            "ownership_mode": "mode_b",
            "cost_source": "cloud_provider",
            "provider": "aws",
            "category": "compute",
            "usage_quantity": 1,
            "usage_unit": "instance_hour",
            "gross_cost_usd": 10,
            "net_cost_usd": 8,
        },
    )
    assert response.status_code == 403


def test_portal_write_and_export_permissions_are_enforced(
    client: TestClient,
    db_session: Session,
) -> None:
    login_payload = _demo_login(client)
    session_token = login_payload["session_token"]
    auth_session = verify_session_token(
        db_session,
        raw_token=session_token,
        signing_secret=get_settings().api_secret,
    )
    assert auth_session is not None
    membership = db_session.get(WorkspaceMembership, auth_session.membership_id)
    assert membership is not None
    role = db_session.get(AuthRole, membership.role_id)
    assert role is not None

    role.permission_keys = ["portal:read"]
    db_session.commit()

    thread = client.post(
        "/api/v1/portal/communication/threads",
        headers={"X-Session-Token": session_token},
        json={
            "tenant_id": login_payload["current_context"]["tenant_id"],
            "workspace_id": login_payload["current_context"]["workspace_id"],
            "project_id": login_payload["current_context"]["project_id"],
            "environment_id": login_payload["current_context"]["environment_id"],
            "thread_type": "support",
            "title": "Denied write",
            "summary": "This should fail.",
        },
    )
    assert thread.status_code == 403

    export = client.get("/api/v1/portal/audit/export", headers={"X-Session-Token": session_token})
    assert export.status_code == 403

"""Verify that synthetic load is reaching portal-facing dashboard surfaces."""

from __future__ import annotations

import time
from dataclasses import dataclass

import httpx

API_BASE_URL = "http://127.0.0.1:8100"


@dataclass(slots=True)
class PortalScope:
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str


def login(client: httpx.Client) -> tuple[str, PortalScope]:
    response = client.post(
        f"{API_BASE_URL}/api/v1/portal-auth/login",
        json={
            "email": "client@acme.demo",
            "password": "demo-client-123",
            "project_slug": "storefront-pulse",
        },
    )
    response.raise_for_status()
    payload = response.json()
    context = payload["current_context"]
    return payload["session_token"], PortalScope(
        tenant_id=context["tenant_id"],
        workspace_id=context["workspace_id"],
        project_id=context["project_id"],
        environment_id=context["environment_id"],
    )


def issue_secret_key(client: httpx.Client, session_token: str, scope: PortalScope) -> str:
    response = client.post(
        f"{API_BASE_URL}/api/v1/auth/api-keys",
        headers={"X-Session-Token": session_token},
        json={
            "tenant_id": scope.tenant_id,
            "workspace_id": scope.workspace_id,
            "project_id": scope.project_id,
            "environment_id": scope.environment_id,
            "key_kind": "secret",
            "label": "Synthetic verification",
            "scopes": ["orchestration:read"],
        },
    )
    response.raise_for_status()
    return response.json()["raw_key"]


def fetch_dashboard_total(client: httpx.Client, secret_key: str, project_id: str) -> int:
    response = client.get(
        f"{API_BASE_URL}/api/v1/dashboard/overview",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": project_id},
    )
    response.raise_for_status()
    return int(response.json()["total_events"])


def fetch_portal_page(client: httpx.Client, session_token: str, route: str) -> dict[str, object]:
    response = client.get(
        f"{API_BASE_URL}/api/v1/portal/{route}",
        headers={"X-Session-Token": session_token},
    )
    response.raise_for_status()
    return response.json()


def main() -> None:
    with httpx.Client(timeout=20.0) as client:
        session_token, scope = login(client)
        secret_key = issue_secret_key(client, session_token, scope)

        before = fetch_dashboard_total(client, secret_key, scope.project_id)
        time.sleep(8)
        after = fetch_dashboard_total(client, secret_key, scope.project_id)

        overview = fetch_portal_page(client, session_token, "overview")
        operations = fetch_portal_page(client, session_token, "operations")
        incidents = fetch_portal_page(client, session_token, "communication")

        overview_chart = next(
            (section for section in overview["sections"] if section["view"] == "chart"),
            None,
        )
        operations_chart = next(
            (section for section in operations["sections"] if section["view"] == "chart"),
            None,
        )

        if after <= before:
            raise SystemExit(
                f"Synthetic load did not increase telemetry rows: before={before} after={after}"
            )
        if not overview_chart or not overview_chart["series"]:
            raise SystemExit("Overview chart is empty.")
        if not operations_chart or not operations_chart["series"]:
            raise SystemExit("Operations chart is empty.")
        if not incidents["sections"]:
            raise SystemExit("Communication page returned no sections.")

        print(
            f"synthetic_load_verified before={before} after={after} "
            f"overview_points={len(overview_chart['series'])} "
            f"operations_points={len(operations_chart['series'])}"
        )


if __name__ == "__main__":
    main()

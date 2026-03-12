"""Verify that synthetic load is reaching portal-facing dashboard surfaces."""

from __future__ import annotations

import os
import time
from dataclasses import dataclass

import httpx

API_BASE_URL = os.getenv("AEGISCLOUD_VERIFY_API_BASE_URL", "http://127.0.0.1:8100")
VERIFY_GROWTH = os.getenv("AEGISCLOUD_VERIFY_GROWTH", "true").strip().lower() in {
    "1",
    "true",
    "yes",
    "on",
}
WAIT_SECONDS = float(os.getenv("AEGISCLOUD_VERIFY_WAIT_SECONDS", "8"))


@dataclass(slots=True)
class PortalScope:
    tenant_id: str
    workspace_id: str
    project_id: str
    environment_id: str


def _request_with_retry(client: httpx.Client, method: str, url: str, **kwargs):
    last_error: Exception | None = None
    for attempt in range(3):
        try:
            response = client.request(method, url, **kwargs)
            response.raise_for_status()
            return response
        except Exception as error:  # noqa: BLE001
            last_error = error
            time.sleep(1 + attempt)
    if last_error is None:
        raise RuntimeError(f"Request failed without an explicit exception for {url}.")
    raise last_error


def login(client: httpx.Client) -> tuple[str, PortalScope]:
    response = _request_with_retry(
        client,
        "POST",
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
    response = _request_with_retry(
        client,
        "POST",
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
    response = _request_with_retry(
        client,
        "GET",
        f"{API_BASE_URL}/api/v1/dashboard/overview",
        headers={"X-Aegis-Key": secret_key},
        params={"project_id": project_id},
    )
    response.raise_for_status()
    return int(response.json()["total_events"])


def fetch_surface(client: httpx.Client, session_token: str, route: str) -> dict[str, object]:
    response = _request_with_retry(
        client,
        "GET",
        f"{API_BASE_URL}/api/v1/portal-data/{route}",
        headers={"X-Session-Token": session_token},
    )
    return response.json()


def assert_surface(route: str, surface: dict[str, object]) -> None:
    if not surface.get("summary"):
        raise SystemExit(f"{route}: summary is empty.")

    if route == "overview" and not surface.get("charts"):
        raise SystemExit("overview: chart collection is empty.")
    if route == "operations" and not surface.get("charts"):
        raise SystemExit("operations: chart collection is empty.")
    if route == "finance" and not surface.get("tables"):
        raise SystemExit("finance: table collection is empty.")
    if route == "orchestration" and not surface.get("runtime_graph"):
        raise SystemExit("orchestration: runtime graph is empty.")
    if route == "communication" and not surface.get("active_thread_id"):
        raise SystemExit("communication: active thread is missing.")
    if route == "database":
        database = surface.get("database") or {}
        if not database.get("tables"):
            raise SystemExit("database: visible tables are empty.")


def main() -> None:
    with httpx.Client(timeout=20.0) as client:
        session_token, scope = login(client)
        secret_key = issue_secret_key(client, session_token, scope)

        before = fetch_dashboard_total(client, secret_key, scope.project_id)
        if VERIFY_GROWTH:
            time.sleep(WAIT_SECONDS)
        after = fetch_dashboard_total(client, secret_key, scope.project_id)

        overview = fetch_surface(client, session_token, "overview")
        operations = fetch_surface(client, session_token, "operations")
        finance = fetch_surface(client, session_token, "finance")
        orchestration = fetch_surface(client, session_token, "orchestration")
        communication = fetch_surface(client, session_token, "communication")
        database = fetch_surface(client, session_token, "database")

        assert_surface("overview", overview)
        assert_surface("operations", operations)
        assert_surface("finance", finance)
        assert_surface("orchestration", orchestration)
        assert_surface("communication", communication)
        assert_surface("database", database)

        if VERIFY_GROWTH and after <= before:
            raise SystemExit(
                f"Synthetic load did not increase telemetry rows: before={before} after={after}"
            )

        print(
            "synthetic_load_verified "
            f"before={before} after={after} "
            f"overview_charts={len(overview['charts'])} "
            f"operations_charts={len(operations['charts'])} "
            f"finance_tables={len(finance['tables'])} "
            f"database_tables={len(database['database']['tables'])}"
        )


if __name__ == "__main__":
    main()

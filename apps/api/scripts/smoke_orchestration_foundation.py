from __future__ import annotations

import argparse
import json
import subprocess
import sys
import time
from pathlib import Path
from urllib import request


def call(
    method: str,
    url: str,
    payload: dict[str, object] | None = None,
    headers: dict[str, str] | None = None,
) -> dict[str, object]:
    body = None if payload is None else json.dumps(payload).encode("utf-8")
    req = request.Request(url, data=body, method=method)
    req.add_header("Content-Type", "application/json")
    for key, value in (headers or {}).items():
        req.add_header(key, value)
    with request.urlopen(req, timeout=10) as response:
        return json.loads(response.read().decode("utf-8"))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--port", type=int, default=8104)
    args = parser.parse_args()

    stdout_path = Path(".server-phase11.log")
    stderr_path = Path(".server-phase11.err")
    stdout_handle = stdout_path.open("w", encoding="utf-8")
    stderr_handle = stderr_path.open("w", encoding="utf-8")
    proc = subprocess.Popen(
        [
            sys.executable,
            "-m",
            "uvicorn",
            "app.main:app",
            "--app-dir",
            "apps/api",
            "--host",
            "127.0.0.1",
            "--port",
            str(args.port),
        ],
        stdout=stdout_handle,
        stderr=stderr_handle,
    )

    try:
        base_url = f"http://127.0.0.1:{args.port}"
        health = None
        for _ in range(30):
            try:
                health = call("GET", f"{base_url}/health")
                if health.get("status") == "ok":
                    break
            except Exception:
                time.sleep(1)
        if health is None or health.get("status") != "ok":
            raise RuntimeError("API failed to start cleanly.")

        bootstrap = call(
            "POST",
            f"{base_url}/api/v1/foundation/bootstrap",
            {
                "tenant_name": "Phase Eleven Labs",
                "workspace_name": "Control",
                "project_name": "Approvals",
                "environment_name": "Production",
                "ownership_mode": "mode_b",
                "provider": "aws",
                "region": "us-east-1",
            },
        )
        session = call(
            "POST",
            f"{base_url}/api/v1/auth/sessions",
            {
                "tenant_id": bootstrap["tenant_id"],
                "workspace_id": bootstrap["workspace_id"],
                "project_id": bootstrap["project_id"],
                "environment_id": bootstrap["environment_id"],
                "subject_id": "usr_phase11_smoke",
                "scopes": ["admin:keys", "orchestration:write"],
            },
        )
        session_headers = {"X-Session-Token": str(session["session_token"])}
        secret = call(
            "POST",
            f"{base_url}/api/v1/auth/api-keys",
            {
                "tenant_id": bootstrap["tenant_id"],
                "workspace_id": bootstrap["workspace_id"],
                "project_id": bootstrap["project_id"],
                "environment_id": bootstrap["environment_id"],
                "key_kind": "secret",
                "label": "Phase 11 Smoke",
                "scopes": ["orchestration:read"],
            },
            headers=session_headers,
        )
        node = call(
            "POST",
            f"{base_url}/api/v1/runtime-graph/nodes",
            {
                "tenant_id": bootstrap["tenant_id"],
                "workspace_id": bootstrap["workspace_id"],
                "project_id": bootstrap["project_id"],
                "environment_id": bootstrap["environment_id"],
                "node_key": "smoke-api",
                "node_type": "service",
                "display_name": "Smoke API",
                "provider": "aws",
                "domain": "control-plane",
                "is_entrypoint": True,
                "health_status": "healthy",
                "attributes": {"service": "api"},
            },
            headers=session_headers,
        )
        capability = call(
            "POST",
            f"{base_url}/api/v1/providers/capabilities",
            {
                "tenant_id": bootstrap["tenant_id"],
                "workspace_id": bootstrap["workspace_id"],
                "project_id": bootstrap["project_id"],
                "environment_id": bootstrap["environment_id"],
                "provider_name": "aws",
                "domain_name": "deployments",
                "capability_key": "rollback",
                "capability_type": "safety",
                "maturity": "ga",
                "requires_approval": True,
                "supports_dry_run": True,
                "connector_key": "aws-deploy",
                "capability_metadata": {"mode": "verified"},
            },
            headers=session_headers,
        )
        mcp = call(
            "POST",
            f"{base_url}/api/v1/mcp/servers",
            {
                "tenant_id": bootstrap["tenant_id"],
                "workspace_id": bootstrap["workspace_id"],
                "project_id": bootstrap["project_id"],
                "environment_id": bootstrap["environment_id"],
                "name": "smoke-mcp",
                "transport": "http",
                "endpoint_url": "https://mcp.example.test/smoke",
                "auth_scheme": "bearer",
                "status": "active",
                "capabilities": ["rollback.trigger"],
                "scopes": ["orchestration:write"],
                "registration_metadata": {"region": "global"},
            },
            headers=session_headers,
        )
        plan = call(
            "POST",
            f"{base_url}/api/v1/orchestration/action-plans",
            {
                "tenant_id": bootstrap["tenant_id"],
                "workspace_id": bootstrap["workspace_id"],
                "project_id": bootstrap["project_id"],
                "environment_id": bootstrap["environment_id"],
                "runtime_node_id": node["runtime_node_id"],
                "capability_id": capability["capability_id"],
                "mcp_server_id": mcp["mcp_server_id"],
                "action_type": "deployment.rollback",
                "target_ref": "release-smoke",
                "rationale": "Smoke verification path",
                "risk_level": "medium",
                "approval_state": "approved",
                "requested_by_subject": "usr_phase11_smoke",
                "plan_metadata": {"source": "smoke"},
            },
            headers=session_headers,
        )
        execution = call(
            "POST",
            f"{base_url}/api/v1/orchestration/action-executions",
            {
                "action_plan_id": plan["action_plan_id"],
                "status": "running",
                "executor_kind": "worker",
                "started_at": "2026-03-11T10:00:00Z",
                "execution_metadata": {"attempt": 1},
            },
            headers=session_headers,
        )
        call(
            "POST",
            f"{base_url}/api/v1/orchestration/action-verifications",
            {
                "action_execution_id": execution["action_execution_id"],
                "verification_status": "passed",
                "verifier_type": "policy-engine",
                "summary": "Smoke check passed",
                "evidence": {"latency_ms": 120},
                "verified_at": "2026-03-11T10:01:00Z",
            },
            headers=session_headers,
        )
        secret_headers = {"X-Aegis-Key": str(secret["raw_key"])}
        graph = call(
            "GET",
            f"{base_url}/api/v1/runtime-graph?project_id={bootstrap['project_id']}",
            headers=secret_headers,
        )
        overview = call(
            "GET",
            f"{base_url}/api/v1/orchestration/overview?project_id={bootstrap['project_id']}",
            headers=secret_headers,
        )
        print(
            json.dumps(
                {
                    "health": health["status"],
                    "project_id": bootstrap["project_id"],
                    "runtime_nodes": len(graph["nodes"]),
                    "action_plans": overview["total_action_plans"],
                    "passed_verifications": overview["passed_verifications"],
                }
            )
        )
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=10)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait(timeout=10)
        stdout_handle.close()
        stderr_handle.close()


if __name__ == "__main__":
    main()

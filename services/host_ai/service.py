"""Host-side AI and monitor status.

This module reads runtime files produced by local developer automation. It is
intentionally read-only so dashboard rendering never mutates source, schemas, or
runtime state.
"""

from __future__ import annotations

import json
import os
import subprocess
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any


REPO_ROOT = Path(__file__).resolve().parents[2]


@dataclass(slots=True)
class HostAiMonitorStatus:
    available: bool
    running: bool
    name: str
    pid: int | None
    model: str
    interval_seconds: int | None
    started_at: str | None
    last_review_at: str | None
    ai_available: bool | None
    safety_mode: str
    applies_changes: bool
    changed_file_count: int
    report_path: str
    approval_required_for: list[str]
    review: str | None


def _read_json(path: Path) -> dict[str, Any]:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {}


def _process_running(pid: int | None) -> bool:
    if not pid:
        return False
    if os.name == "nt":
        result = subprocess.run(
            ["tasklist", "/FI", f"PID eq {pid}", "/FO", "CSV"],
            capture_output=True,
            text=True,
            timeout=3,
            check=False,
        )
        return f'"{pid}"' in result.stdout
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    return True


def read_host_ai_monitor_status() -> HostAiMonitorStatus:
    manifest = _read_json(REPO_ROOT / ".runtime" / "schema-ai-monitor.json")
    report = _read_json(REPO_ROOT / ".runtime" / "schema-ai-monitor" / "latest-report.json")
    ai = report.get("ai") if isinstance(report.get("ai"), dict) else {}
    safety = report.get("safety") if isinstance(report.get("safety"), dict) else {}
    changes = report.get("changes") if isinstance(report.get("changes"), list) else []
    pid = manifest.get("pid")
    pid = int(pid) if isinstance(pid, (int, str)) and str(pid).isdigit() else None

    return HostAiMonitorStatus(
        available=bool(manifest),
        running=_process_running(pid),
        name=str(manifest.get("name") or "AegisX Schema AI Monitor"),
        pid=pid,
        model=str(manifest.get("model") or ai.get("model") or "qwen2.5-coder:7b"),
        interval_seconds=manifest.get("intervalSeconds")
        if isinstance(manifest.get("intervalSeconds"), int)
        else None,
        started_at=manifest.get("startedAt") if isinstance(manifest.get("startedAt"), str) else None,
        last_review_at=report.get("generatedAt") if isinstance(report.get("generatedAt"), str) else None,
        ai_available=ai.get("ok") if isinstance(ai.get("ok"), bool) else None,
        safety_mode=str(manifest.get("safetyMode") or safety.get("mode") or "review-only"),
        applies_changes=bool(safety.get("appliesChanges")),
        changed_file_count=len(changes),
        report_path=str(manifest.get("report") or ".runtime/schema-ai-monitor/latest-report.md"),
        approval_required_for=[
            str(item)
            for item in safety.get(
                "requiresHumanApprovalFor",
                [
                    "database migrations",
                    "schema compatibility changes",
                    "SDK contract edits",
                    "dashboard client rewrites",
                    "model training/deployment changes",
                ],
            )
        ],
        review=ai.get("response") if isinstance(ai.get("response"), str) else None,
    )


def host_ai_monitor_payload() -> dict[str, Any]:
    status = read_host_ai_monitor_status()
    return {
        "available": status.available,
        "running": status.running,
        "name": status.name,
        "pid": status.pid,
        "model": status.model,
        "interval_seconds": status.interval_seconds,
        "started_at": status.started_at,
        "last_review_at": status.last_review_at,
        "ai_available": status.ai_available,
        "safety_mode": status.safety_mode,
        "applies_changes": status.applies_changes,
        "changed_file_count": status.changed_file_count,
        "report_path": status.report_path,
        "approval_required_for": status.approval_required_for,
        "review": status.review,
        "read_at": datetime.utcnow().isoformat() + "Z",
    }

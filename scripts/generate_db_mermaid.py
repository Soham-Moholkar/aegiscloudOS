#!/usr/bin/env python3
"""Generate Mermaid ER diagrams for the repository database models."""

from __future__ import annotations

import argparse
import os
import re
import sys
from pathlib import Path

from sqlalchemy import MetaData, create_engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.schema import Table


REPO_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_OUT_DIR = REPO_ROOT / "docs" / "architecture" / "generated-graphs" / "database"

DOMAIN_GROUPS = {
    "core-identity-projects": {
        "tenants",
        "workspaces",
        "projects",
        "project_environments",
        "identity_users",
        "auth_roles",
        "permission_definitions",
        "workspace_memberships",
        "auth_sessions",
        "api_keys",
    },
    "observability": {
        "telemetry_events",
        "observe_graph_snapshots",
        "observe_graph_nodes",
        "observe_graph_edges",
        "observe_region_stats",
        "observe_process_links",
        "observe_dashboards",
        "observe_dashboard_widgets",
        "observe_notebooks",
    },
    "operations-finance-governance": {
        "provider_domain_capabilities",
        "mcp_server_registrations",
        "action_plans",
        "action_executions",
        "action_verifications",
        "cost_records",
        "invoices",
        "invoice_line_items",
        "savings_baselines",
        "savings_records",
        "audit_events",
        "communication_threads",
        "communication_messages",
        "runtime_graph_nodes",
        "runtime_graph_edges",
    },
}


def metadata_from_engine(database_url: str) -> MetaData:
    engine = create_engine(database_url, future=True)
    meta = MetaData()
    meta.reflect(bind=engine)
    return meta


def metadata_from_models() -> MetaData:
    if str(REPO_ROOT) not in sys.path:
        sys.path.insert(0, str(REPO_ROOT))
    apps_api = REPO_ROOT / "apps" / "api"
    if str(apps_api) not in sys.path:
        sys.path.insert(0, str(apps_api))

    from app.db.base import Base  # noqa: PLC0415

    return Base.metadata


def mermaid_identifier(value: str) -> str:
    return re.sub(r"[^A-Za-z0-9_]", "_", value).upper()


def mermaid_type(value: object) -> str:
    raw = str(value).split("(", 1)[0]
    normalized = re.sub(r"[^A-Za-z0-9_]", "_", raw).strip("_")
    return normalized or "UNKNOWN"


def table_block(table: Table) -> str:
    lines = [f"{mermaid_identifier(table.name)} {{"]
    for column in table.columns:
        flags: list[str] = []
        if column.primary_key:
            flags.append("PK")
        if column.foreign_keys:
            flags.append("FK")
        flag_text = f" {','.join(flags)}" if flags else ""
        lines.append(f"  {mermaid_type(column.type)} {column.name}{flag_text}")
    lines.append("}")
    return "\n".join(lines)


def relationship_lines(meta: MetaData, table_names: set[str]) -> list[str]:
    relationships: list[str] = []
    for table in meta.sorted_tables:
        if table.name not in table_names:
            continue
        for foreign_key in table.foreign_keys:
            parent_table = foreign_key.column.table.name
            if parent_table not in table_names:
                continue
            parent = mermaid_identifier(parent_table)
            child = mermaid_identifier(table.name)
            relationships.append(
                f'{parent} ||--o{{ {child} : "{foreign_key.column.name} to {foreign_key.parent.name}"'
            )
    return sorted(set(relationships))


def build_mermaid(meta: MetaData, table_names: set[str]) -> str:
    selected_tables = [table for table in meta.sorted_tables if table.name in table_names]
    parts = ["erDiagram"]
    parts.extend(table_block(table) for table in selected_tables)
    parts.extend(relationship_lines(meta, table_names))
    return "\n\n".join(parts) + "\n"


def write_diagram(out_dir: Path, name: str, diagram: str) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    path = out_dir / f"{name}.mmd"
    path.write_text(diagram, encoding="utf-8")
    return path


def write_index(out_dir: Path, diagrams: list[tuple[str, Path]]) -> None:
    lines = [
        "# Database ER Diagrams",
        "",
        "Generated from the SQLAlchemy model metadata imported by `apps/api/app/db/base.py`.",
        "",
    ]
    for title, path in diagrams:
        stem = path.stem
        lines.extend(
            [
                f"## {title}",
                "",
                f"- Mermaid source: `{path.name}`",
                f"- Rendered PNG: `{stem}.png`",
                f"- Rendered SVG: `{stem}.svg`",
                "",
            ]
        )
    (out_dir / "README.md").write_text("\n".join(lines), encoding="utf-8")


def load_metadata() -> MetaData:
    database_url = os.getenv("DATABASE_URL")
    if database_url:
        try:
            print("Reflecting live DB from DATABASE_URL...")
            return metadata_from_engine(database_url)
        except SQLAlchemyError as exc:
            print(f"Live DB reflection failed, falling back to models: {exc}")

    print("Generating diagrams from declarative SQLAlchemy metadata...")
    return metadata_from_models()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out-dir", type=Path, default=DEFAULT_OUT_DIR)
    args = parser.parse_args()

    meta = load_metadata()
    all_table_names = {table.name for table in meta.sorted_tables}

    diagrams: list[tuple[str, Path]] = []
    diagrams.append(
        (
            "Full Schema",
            write_diagram(args.out_dir, "database_er_full", build_mermaid(meta, all_table_names)),
        )
    )
    for group_name, requested_tables in DOMAIN_GROUPS.items():
        available_tables = requested_tables & all_table_names
        diagrams.append(
            (
                group_name.replace("-", " ").title(),
                write_diagram(
                    args.out_dir,
                    f"database_er_{group_name}",
                    build_mermaid(meta, available_tables),
                ),
            )
        )

    write_index(args.out_dir, diagrams)
    for _, path in diagrams:
        print(f"Wrote {path.relative_to(REPO_ROOT)}")
    print(f"Wrote {(args.out_dir / 'README.md').relative_to(REPO_ROOT)}")


if __name__ == "__main__":
    main()

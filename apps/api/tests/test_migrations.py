from __future__ import annotations

from pathlib import Path

from alembic.config import Config
from sqlalchemy import create_engine, inspect

from alembic import command


def test_alembic_upgrade_creates_foundation_tables(tmp_path: Path) -> None:
    database_url = f"sqlite:///{(tmp_path / 'migration-check.db').as_posix()}"

    config = Config("apps/api/alembic.ini")
    config.set_main_option("script_location", "apps/api/alembic")
    config.set_main_option("sqlalchemy.url", database_url)
    command.upgrade(config, "head")

    inspector = inspect(create_engine(database_url))
    tables = set(inspector.get_table_names())
    assert {
        "tenants",
        "workspaces",
        "projects",
        "project_environments",
        "auth_sessions",
        "identity_users",
        "permission_definitions",
        "auth_roles",
        "workspace_memberships",
        "api_keys",
        "audit_events",
        "telemetry_events",
        "cost_records",
        "savings_baseline_models",
        "savings_records",
        "invoices",
        "invoice_line_items",
        "runtime_graph_nodes",
        "runtime_graph_edges",
        "provider_domain_capabilities",
        "mcp_server_registrations",
        "action_plans",
        "action_executions",
        "action_verifications",
        "communication_threads",
        "communication_messages",
    }.issubset(tables)

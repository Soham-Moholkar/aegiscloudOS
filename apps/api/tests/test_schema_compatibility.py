from __future__ import annotations

from pathlib import Path

from sqlalchemy import create_engine, inspect, text

from app.db.session import ensure_sqlite_schema_compatibility


def test_legacy_auth_sessions_table_gets_identity_columns(tmp_path: Path) -> None:
    database_path = tmp_path / "legacy-schema.db"
    engine = create_engine(
        f"sqlite:///{database_path}",
        connect_args={"check_same_thread": False},
        future=True,
    )

    with engine.begin() as connection:
        connection.execute(
            text(
                """
                CREATE TABLE auth_sessions (
                    tenant_id VARCHAR(36),
                    workspace_id VARCHAR(36),
                    project_id VARCHAR(36),
                    environment_id VARCHAR(36),
                    subject_id VARCHAR(120) NOT NULL,
                    subject_email VARCHAR(255) NOT NULL,
                    token_hash VARCHAR(128) NOT NULL,
                    scopes JSON NOT NULL,
                    expires_at DATETIME NOT NULL,
                    last_seen_at DATETIME NOT NULL,
                    is_active BOOLEAN NOT NULL,
                    id VARCHAR(36) PRIMARY KEY,
                    created_at DATETIME NOT NULL,
                    updated_at DATETIME NOT NULL
                )
                """
            )
        )

    ensure_sqlite_schema_compatibility(engine)

    inspector = inspect(engine)
    columns = {column["name"] for column in inspector.get_columns("auth_sessions")}
    indexes = {index["name"] for index in inspector.get_indexes("auth_sessions")}

    assert "user_id" in columns
    assert "membership_id" in columns
    assert "ix_auth_sessions_user_id" in indexes
    assert "ix_auth_sessions_membership_id" in indexes

"""Database engine and session helpers."""

from __future__ import annotations

from functools import lru_cache
from logging import getLogger

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.db.base import Base

logger = getLogger(__name__)


@lru_cache
def _build_engine(database_url: str, sql_echo: bool) -> Engine:
    connect_args = (
        {"check_same_thread": False, "timeout": 30}
        if database_url.startswith("sqlite")
        else {}
    )
    engine = create_engine(database_url, echo=sql_echo, connect_args=connect_args, future=True)

    if database_url.startswith("sqlite"):
        @event.listens_for(engine, "connect")
        def _configure_sqlite(dbapi_connection, _connection_record) -> None:  # type: ignore[no-redef]
            cursor = dbapi_connection.cursor()
            cursor.execute("PRAGMA foreign_keys=ON")
            cursor.execute("PRAGMA journal_mode=WAL")
            cursor.execute("PRAGMA busy_timeout=30000")
            cursor.close()

    return engine


@lru_cache
def _build_session_factory(database_url: str, sql_echo: bool) -> sessionmaker[Session]:
    return sessionmaker(
        bind=_build_engine(database_url, sql_echo),
        autoflush=False,
        autocommit=False,
        expire_on_commit=False,
        class_=Session,
    )


def get_engine() -> Engine:
    settings = get_settings()
    return _build_engine(settings.database_url, settings.sql_echo)


def get_session_factory() -> sessionmaker[Session]:
    settings = get_settings()
    return _build_session_factory(settings.database_url, settings.sql_echo)


def ensure_sqlite_schema_compatibility(engine: Engine) -> None:
    """Patch legacy local SQLite schemas created before additive column changes existed."""

    if engine.dialect.name != "sqlite":
        return

    inspector = inspect(engine)
    if "auth_sessions" not in inspector.get_table_names():
        return

    existing_columns = {column["name"] for column in inspector.get_columns("auth_sessions")}
    missing_columns = {
        "user_id": "ALTER TABLE auth_sessions ADD COLUMN user_id VARCHAR(36)",
        "membership_id": "ALTER TABLE auth_sessions ADD COLUMN membership_id VARCHAR(36)",
    }
    pending_statements = [
        statement
        for column, statement in missing_columns.items()
        if column not in existing_columns
    ]
    if not pending_statements:
        return

    logger.warning(
        "Repairing legacy SQLite auth_sessions schema by adding missing columns: %s",
        ", ".join(
            column
            for column in missing_columns
            if column not in existing_columns
        ),
    )
    with engine.begin() as connection:
        for statement in pending_statements:
            connection.execute(text(statement))
        connection.execute(
            text("CREATE INDEX IF NOT EXISTS ix_auth_sessions_user_id ON auth_sessions (user_id)")
        )
        connection.execute(
            text(
                "CREATE INDEX IF NOT EXISTS ix_auth_sessions_membership_id "
                "ON auth_sessions (membership_id)"
            )
        )


def initialize_database() -> None:
    engine = get_engine()
    Base.metadata.create_all(bind=engine)
    ensure_sqlite_schema_compatibility(engine)


def reset_database_caches() -> None:
    _build_session_factory.cache_clear()
    _build_engine.cache_clear()

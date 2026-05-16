"""Alembic environment for the AegisCloud API.

This module configures Alembic's runtime environment for generating and
applying migrations for the API service. It wires Alembic into the
application's SQLAlchemy metadata, resolves the runtime database URL, and
provides two execution modes:

- offline: render SQL as text without opening a DB connection (useful for
  generating SQL scripts)
- online: open a DB connection and apply migrations directly

Only non-functional comments were added; no behavior is changed.
"""

from __future__ import annotations

from logging.config import fileConfig

from sqlalchemy import engine_from_config, pool

from alembic import context
from app.core.config import get_settings
from app.db.base import Base

# Alembic configuration object (parsed from alembic.ini) used by this env.
config = context.config

# If the alembic.ini file specified a logging config, apply it so migration
# logging follows the project's configured logging rules.
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

# The MetaData object the autogeneration engine inspects to compute
# differences between models and the database schema.
target_metadata = Base.metadata

# Resolve the SQLAlchemy URL. Prefer the value provided in alembic.ini; if
# missing, fall back to the application's configured database URL. This lets
# CI or production override the URL via alembic.ini while local dev can use
# application settings.
configured_url = config.get_main_option("sqlalchemy.url") or get_settings().database_url
config.set_main_option("sqlalchemy.url", configured_url)


def run_migrations_offline() -> None:
    """Run migrations in 'offline' mode.

    Offline mode emits SQL text for the migration operations without
    establishing a database connection. Use this to generate SQL scripts or
    when the environment cannot access the target database directly.
    """
    context.configure(
        # Use the resolved DB URL so the generated SQL uses the correct
        # dialect and quoting rules.
        url=config.get_main_option("sqlalchemy.url"),
        target_metadata=target_metadata,
        # Inline bound parameters into the generated SQL for a cleaner
        # standalone script output.
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    # Begin the migration transaction scope and render the migration SQL.
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Run migrations in 'online' mode by opening a DB connection.

    Online mode is the normal execution path used when applying migrations
    directly to a live database (for example in CI, staging, or production).
    """
    # Build an Engine from the alembic config (reads keys prefixed with
    # 'sqlalchemy.' such as sqlalchemy.url which we set above).
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )

    # Use the engine to obtain a connection and configure Alembic's context
    # with it, so migration operations run against a live DB connection.
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)

        # Run migrations inside a transaction scope on the live connection.
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    # Choose path based on how Alembic was invoked.
    run_migrations_offline()
else:
    run_migrations_online()

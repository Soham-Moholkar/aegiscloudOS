"""API test fixtures."""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    database_path = tmp_path / "control-plane.db"
    monkeypatch.setenv("AEGISCLOUD_DATABASE_URL", f"sqlite:///{database_path.as_posix()}")
    monkeypatch.setenv("AEGISCLOUD_AUTO_CREATE_TABLES", "true")
    monkeypatch.setenv("AEGISCLOUD_API_SECRET", "test-control-plane-secret")
    monkeypatch.setenv("AEGISCLOUD_ENVIRONMENT", "test")

    from app.core.config import get_settings
    from app.db.base import Base
    from app.db.session import get_engine, reset_database_caches
    from app.main import create_app

    get_settings.cache_clear()
    reset_database_caches()
    engine = get_engine()
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)

    with TestClient(create_app()) as test_client:
        yield test_client

    Base.metadata.drop_all(bind=engine)
    get_settings.cache_clear()
    reset_database_caches()


@pytest.fixture()
def db_session() -> Iterator[Session]:
    from app.db.session import get_session_factory

    session = get_session_factory()()
    try:
        yield session
    finally:
        session.close()

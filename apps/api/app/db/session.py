"""Database engine and session helpers."""

from __future__ import annotations

from functools import lru_cache

from sqlalchemy import create_engine
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings
from app.db.base import Base


@lru_cache
def _build_engine(database_url: str, sql_echo: bool) -> Engine:
    connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
    return create_engine(database_url, echo=sql_echo, connect_args=connect_args, future=True)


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


def initialize_database() -> None:
    Base.metadata.create_all(bind=get_engine())


def reset_database_caches() -> None:
    _build_session_factory.cache_clear()
    _build_engine.cache_clear()

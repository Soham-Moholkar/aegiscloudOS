"""Configuration management for the control-plane API."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "AegisCloud Control Plane"
    environment: Literal["development", "test", "staging", "production"] = "development"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./tmp/aegiscloud-controlplane.db"
    redis_url: str = "redis://localhost:6379/0"
    api_secret: str = "dev-control-plane-secret"
    session_ttl_minutes: int = 480
    publishable_rate_limit_per_minute: int = 120
    secret_rate_limit_per_minute: int = 240
    docs_enabled: bool = True
    auto_create_tables: bool = True
    sql_echo: bool = False

    model_config = SettingsConfigDict(
        env_prefix="AEGISCLOUD_",
        case_sensitive=False,
    )


@lru_cache
def get_settings() -> Settings:
    return Settings()

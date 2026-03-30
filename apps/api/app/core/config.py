"""Configuration management for the control-plane API."""

from __future__ import annotations

from functools import lru_cache
from typing import Literal

from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_DEV_API_SECRET = "dev-control-plane-secret"


def _parse_csv(value: str) -> list[str]:
    return [entry.strip() for entry in value.split(",") if entry.strip()]


class Settings(BaseSettings):
    app_name: str = "AegisCloud Control Plane"
    environment: Literal["development", "test", "staging", "production"] = "development"
    api_v1_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./tmp/aegiscloud-controlplane.db"
    redis_url: str = "redis://localhost:6379/0"
    api_secret: str = DEFAULT_DEV_API_SECRET
    session_ttl_minutes: int = 480
    publishable_rate_limit_per_minute: int = 120
    secret_rate_limit_per_minute: int = 240
    docs_enabled: bool | None = None
    auto_create_tables: bool | None = None
    demo_mode: bool | None = None
    setup_mode: bool = False
    setup_token: str | None = None
    allowed_origins: str = (
        "http://127.0.0.1:3000,"
        "http://127.0.0.1:3001,"
        "http://127.0.0.1:3210,"
        "http://localhost:3000,"
        "http://localhost:3001,"
        "http://localhost:3210,"
        "https://aegiscloud.example"
    )
    trusted_hosts: str = "127.0.0.1,localhost,testserver,host.docker.internal"
    max_request_body_bytes: int = 1_048_576
    sql_echo: bool = False

    model_config = SettingsConfigDict(
        env_prefix="AEGISCLOUD_",
        case_sensitive=False,
    )

    @property
    def resolved_docs_enabled(self) -> bool:
        if self.docs_enabled is not None:
            return self.docs_enabled
        return self.environment != "production"

    @property
    def resolved_auto_create_tables(self) -> bool:
        if self.auto_create_tables is not None:
            return self.auto_create_tables
        return self.environment in {"development", "test"}

    @property
    def resolved_demo_mode(self) -> bool:
        if self.demo_mode is not None:
            return self.demo_mode
        return self.environment in {"development", "test"}

    @property
    def parsed_allowed_origins(self) -> list[str]:
        return _parse_csv(self.allowed_origins)

    @property
    def parsed_trusted_hosts(self) -> list[str]:
        return _parse_csv(self.trusted_hosts)

    def validate_runtime(self) -> None:
        if self.environment != "production":
            return
        if self.api_secret == DEFAULT_DEV_API_SECRET:
            raise RuntimeError("AEGISCLOUD_API_SECRET must be set in production.")
        if self.resolved_auto_create_tables:
            raise RuntimeError(
                "AEGISCLOUD_AUTO_CREATE_TABLES must remain disabled in production."
            )
        if self.resolved_docs_enabled:
            raise RuntimeError("AEGISCLOUD_DOCS_ENABLED must remain disabled in production.")
        if self.setup_mode and not self.setup_token:
            raise RuntimeError("AEGISCLOUD_SETUP_TOKEN is required when setup mode is enabled.")


@lru_cache
def get_settings() -> Settings:
    return Settings()

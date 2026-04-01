"""FastAPI entrypoint for the AegisCloud control plane."""

from __future__ import annotations

from fastapi import FastAPI

from app.api.routers import (
    auth,
    billing,
    dashboard,
    foundation,
    health,
    mcp,
    observe,
    orchestration,
    portal,
    portal_auth,
    portal_data,
    providers,
    runtime_graph,
    telemetry,
)
from app.core.config import get_settings
from app.core.correlation import install_correlation_middleware
from app.core.security import install_security_middleware
from app.db.session import initialize_database


def create_app() -> FastAPI:
    settings = get_settings()
    settings.validate_runtime()
    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description=(
            "Control-plane foundation for AegisCloud OS covering tenancy, sessions, "
            "API keys, telemetry ingestion, billing, runtime graph management, "
            "provider and MCP registration, and approval-aware orchestration."
        ),
        docs_url="/docs" if settings.resolved_docs_enabled else None,
        openapi_url="/openapi.json" if settings.resolved_docs_enabled else None,
    )
    install_correlation_middleware(app)
    install_security_middleware(app, settings)

    if settings.resolved_auto_create_tables:
        initialize_database()

    app.include_router(health.router)
    app.include_router(foundation.router, prefix=settings.api_v1_prefix)
    app.include_router(auth.router, prefix=settings.api_v1_prefix)
    app.include_router(telemetry.router, prefix=settings.api_v1_prefix)
    app.include_router(dashboard.router, prefix=settings.api_v1_prefix)
    app.include_router(billing.router, prefix=settings.api_v1_prefix)
    app.include_router(runtime_graph.router, prefix=settings.api_v1_prefix)
    app.include_router(providers.router, prefix=settings.api_v1_prefix)
    app.include_router(mcp.router, prefix=settings.api_v1_prefix)
    app.include_router(orchestration.router, prefix=settings.api_v1_prefix)
    app.include_router(portal_auth.router, prefix=settings.api_v1_prefix)
    app.include_router(portal.router, prefix=settings.api_v1_prefix)
    app.include_router(portal_data.router, prefix=settings.api_v1_prefix)
    app.include_router(observe.router, prefix=settings.api_v1_prefix)

    return app


app = create_app()

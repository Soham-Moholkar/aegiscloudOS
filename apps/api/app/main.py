"""FastAPI entrypoint for the AegisCloud control plane.

This module builds and configures the FastAPI `app` instance used by the
control-plane service. It registers routers for the service boundaries and
configures middleware and optional auto-initialization hooks.

Important responsibilities:
- Resolve configuration via `get_settings()`
- Install correlation and security middleware
- Optionally auto-create database tables in development/test runs
- Mount API routers under the configured API prefix
"""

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
    """Construct and configure the FastAPI application instance.

    Steps taken:
    1. Load and validate runtime settings.
    2. Create the FastAPI app with optional docs/openapi endpoints based
       on configuration (docs may be disabled in production for security).
    3. Install cross-cutting middleware (correlation IDs, security hooks).
    4. Optionally initialize DB schema when running with a development
       configuration (controlled by `resolved_auto_create_tables`).
    5. Register API routers under the configured API prefix.
    """
    settings = get_settings()
    # Validate that the runtime environment meets any checks required by
    # the service (e.g., required env vars, secrets, or configuration shape).
    settings.validate_runtime()

    app = FastAPI(
        title=settings.app_name,
        version="0.1.0",
        description=(
            "Control-plane foundation for AegisCloud OS covering tenancy, sessions, "
            "API keys, telemetry ingestion, billing, runtime graph management, "
            "provider and MCP registration, and approval-aware orchestration."
        ),
        # Docs and OpenAPI can be disabled by configuration for hardening.
        docs_url="/docs" if settings.resolved_docs_enabled else None,
        openapi_url="/openapi.json" if settings.resolved_docs_enabled else None,
    )

    # Install middleware for correlation IDs (traces) and security headers
    # / authentication enforcement.
    install_correlation_middleware(app)
    install_security_middleware(app, settings)

    # Development convenience: when enabled, ensure tables exist before
    # the app starts. In production this should be disabled and migrations
    # applied explicitly.
    if settings.resolved_auto_create_tables:
        initialize_database()

    # Register the health route without an API prefix so it can be used by
    # load balancers and probes. All other routers are mounted under the
    # configured API v1 prefix for clearer namespacing.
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

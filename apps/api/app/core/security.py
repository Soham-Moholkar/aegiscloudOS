"""Security middleware and request hardening helpers."""

from __future__ import annotations

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app.core.config import Settings


def install_security_middleware(app: FastAPI, settings: Settings) -> None:
    if settings.parsed_trusted_hosts:
        app.add_middleware(
            TrustedHostMiddleware,
            allowed_hosts=settings.parsed_trusted_hosts,
        )

    if settings.parsed_allowed_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.parsed_allowed_origins,
            allow_credentials=True,
            allow_methods=["GET", "POST", "OPTIONS"],
            allow_headers=[
                "Content-Type",
                "X-Aegis-CSRF",
                "X-Aegis-Key",
                "X-Aegis-Setup-Token",
                "X-Correlation-ID",
                "X-Session-Token",
            ],
            expose_headers=["X-Correlation-ID"],
        )

    @app.middleware("http")
    async def security_headers(request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length and int(content_length) > settings.max_request_body_bytes:
            return JSONResponse(
                {"detail": "Request body exceeds the configured size limit."},
                status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            )

        response = await call_next(request)
        response.headers.setdefault(
            "Permissions-Policy",
            "camera=(), geolocation=(), microphone=()",
        )
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        if settings.environment == "production":
            response.headers.setdefault(
                "Strict-Transport-Security",
                "max-age=31536000; includeSubDomains",
            )
        return response

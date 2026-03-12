"""Request correlation middleware."""

from __future__ import annotations

from uuid import uuid4

from fastapi import FastAPI, Request, Response

CORRELATION_ID_HEADER = "X-Correlation-ID"


def install_correlation_middleware(app: FastAPI) -> None:
    @app.middleware("http")
    async def correlation_middleware(request: Request, call_next) -> Response:  # type: ignore[override]
        correlation_id = request.headers.get(CORRELATION_ID_HEADER) or f"corr_{uuid4().hex}"
        request.state.correlation_id = correlation_id
        response = await call_next(request)
        response.headers[CORRELATION_ID_HEADER] = correlation_id
        return response

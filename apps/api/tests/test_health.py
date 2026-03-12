from __future__ import annotations

from fastapi.testclient import TestClient


def test_health_endpoint_reports_status_and_correlation_id(client: TestClient) -> None:
    response = client.get("/health", headers={"X-Correlation-ID": "corr_test_health"})

    assert response.status_code == 200
    assert response.json()["status"] == "ok"
    assert response.headers["X-Correlation-ID"] == "corr_test_health"
    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert response.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"

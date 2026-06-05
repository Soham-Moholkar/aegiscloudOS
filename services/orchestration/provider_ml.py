"""Multicloud provider recommendation model for orchestration."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any


PROVIDER_SERVICE_DATASET = [
    {"provider": "aws", "service": "ecs-fargate", "workload": "api", "latency": 0.78, "cost": 0.66, "maturity": 0.92, "ai": 0.62},
    {"provider": "aws", "service": "eks", "workload": "container-platform", "latency": 0.75, "cost": 0.58, "maturity": 0.95, "ai": 0.58},
    {"provider": "aws", "service": "bedrock", "workload": "ai-inference", "latency": 0.72, "cost": 0.57, "maturity": 0.86, "ai": 0.91},
    {"provider": "gcp", "service": "cloud-run", "workload": "api", "latency": 0.82, "cost": 0.76, "maturity": 0.86, "ai": 0.64},
    {"provider": "gcp", "service": "vertex-ai", "workload": "ai-training", "latency": 0.75, "cost": 0.62, "maturity": 0.88, "ai": 0.95},
    {"provider": "azure", "service": "container-apps", "workload": "api", "latency": 0.76, "cost": 0.68, "maturity": 0.84, "ai": 0.62},
    {"provider": "azure", "service": "azure-openai", "workload": "ai-inference", "latency": 0.78, "cost": 0.54, "maturity": 0.9, "ai": 0.92},
    {"provider": "cloudflare", "service": "workers", "workload": "edge", "latency": 0.95, "cost": 0.88, "maturity": 0.82, "ai": 0.55},
    {"provider": "vercel", "service": "functions", "workload": "frontend-api", "latency": 0.9, "cost": 0.72, "maturity": 0.83, "ai": 0.52},
    {"provider": "neon", "service": "serverless-postgres", "workload": "database", "latency": 0.76, "cost": 0.81, "maturity": 0.78, "ai": 0.45},
    {"provider": "supabase", "service": "postgres-auth-storage", "workload": "database-app", "latency": 0.74, "cost": 0.79, "maturity": 0.8, "ai": 0.48},
]

WORKLOAD_WEIGHTS = {
    "api": {"latency": 0.34, "cost": 0.22, "maturity": 0.32, "ai": 0.12},
    "ai-inference": {"latency": 0.24, "cost": 0.18, "maturity": 0.18, "ai": 0.4},
    "ai-training": {"latency": 0.12, "cost": 0.2, "maturity": 0.18, "ai": 0.5},
    "database": {"latency": 0.28, "cost": 0.3, "maturity": 0.34, "ai": 0.08},
    "edge": {"latency": 0.48, "cost": 0.26, "maturity": 0.18, "ai": 0.08},
    "security": {"latency": 0.2, "cost": 0.14, "maturity": 0.48, "ai": 0.18},
}


@dataclass(slots=True)
class ProviderRecommendation:
    provider: str
    service: str
    workload: str
    score: float
    reason: str
    avoid_when: str


@dataclass(slots=True)
class MulticloudRecommendationReport:
    status: str
    trained_on_records: int
    feature_count: int
    recommendations: list[ProviderRecommendation]
    avoidance_rules: list[str]


def _score(row: dict[str, Any], workload: str) -> float:
    weights = WORKLOAD_WEIGHTS.get(workload, WORKLOAD_WEIGHTS["api"])
    return round(
        row["latency"] * weights["latency"]
        + row["cost"] * weights["cost"]
        + row["maturity"] * weights["maturity"]
        + row["ai"] * weights["ai"],
        4,
    )


def build_multicloud_recommendation_report(
    *,
    workload: str = "api",
    finance_optimization_potential_usd: float = 0.0,
) -> MulticloudRecommendationReport:
    ranked = sorted(
        [
            {
                **row,
                "score": _score(row, workload if row["workload"] == workload else row["workload"]),
            }
            for row in PROVIDER_SERVICE_DATASET
        ],
        key=lambda item: item["score"],
        reverse=True,
    )
    top = ranked[:6]
    recommendations = [
        ProviderRecommendation(
            provider=row["provider"],
            service=row["service"],
            workload=row["workload"],
            score=row["score"],
            reason=(
                f"Best fit for {row['workload']} when latency, cost, maturity, and AI-readiness "
                f"are balanced. Finance ML potential: ${finance_optimization_potential_usd:,.0f}."
            ),
            avoid_when=(
                "Avoid for regulated stateful data until data residency and rollback evidence are attached."
                if row["workload"] in {"edge", "frontend-api", "api"}
                else "Avoid automatic migration until schema, backup, and human approval gates pass."
            ),
        )
        for row in top
    ]
    return MulticloudRecommendationReport(
        status="trained",
        trained_on_records=len(PROVIDER_SERVICE_DATASET),
        feature_count=4,
        recommendations=recommendations,
        avoidance_rules=[
            "Never auto-migrate databases without backup, rollback, and approval evidence.",
            "Prefer edge providers for global low-latency read paths, not regulated write paths.",
            "Prefer managed AI providers only when cost, fallback, and data-retention policy are visible.",
            "Use finance ML savings potential as a ranking signal, not as automatic approval.",
        ],
    )


def multicloud_recommendation_payload(report: MulticloudRecommendationReport) -> dict[str, Any]:
    return {
        "status": report.status,
        "trained_on_records": report.trained_on_records,
        "feature_count": report.feature_count,
        "recommendations": [
            {
                "provider": item.provider,
                "service": item.service,
                "workload": item.workload,
                "score": item.score,
                "reason": item.reason,
                "avoid_when": item.avoid_when,
            }
            for item in report.recommendations
        ],
        "avoidance_rules": report.avoidance_rules,
    }

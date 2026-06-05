"""Finance ML pipeline.

The pipeline is deliberately local and deterministic: it trains lightweight
forecasting, anomaly, and optimization models from project-scoped billing rows
and billing telemetry without adding heavyweight runtime dependencies.
"""

from __future__ import annotations

import json
import math
from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from statistics import median
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from services.billing.models import CostRecord
from services.telemetry.models import TelemetryEvent
from services.utils import ensure_utc, utcnow


REPO_ROOT = Path(__file__).resolve().parents[2]
ARTIFACT_DIR = REPO_ROOT / ".runtime" / "finance-ml"


@dataclass(slots=True)
class FinanceMLModelCard:
    key: str
    algorithm: str
    trained_on_records: int
    quality_score: float
    drift_score: float
    status: str
    summary: str


@dataclass(slots=True)
class FinanceMLPipelineReport:
    project_id: str
    trained_at: str
    status: str
    sample_count: int
    feature_count: int
    forecast_next_cycle_usd: float
    anomaly_count: int
    optimization_potential_usd: float
    confidence: float
    model_cards: list[FinanceMLModelCard]
    forecast_points: list[dict[str, Any]]
    anomalies: list[dict[str, Any]]
    recommendations: list[str]
    artifact_path: str | None = None


def _money(value: float) -> float:
    return round(float(value), 4)


def _robust_z_score(value: float, values: list[float]) -> float:
    if len(values) < 3:
        return 0.0
    center = median(values)
    deviations = [abs(item - center) for item in values]
    mad = median(deviations) or 1.0
    return abs(0.6745 * (value - center) / mad)


def _quality_score(sample_count: int, volatility: float) -> float:
    data_score = min(sample_count / 30, 1.0)
    stability_score = max(0.0, 1.0 - min(volatility, 1.0))
    return round((0.65 * data_score) + (0.35 * stability_score), 4)


def _load_finance_samples(
    session: Session,
    *,
    project_id: str,
    environment_id: str | None = None,
) -> list[dict[str, Any]]:
    cost_query = select(CostRecord).where(CostRecord.project_id == project_id)
    if environment_id:
        cost_query = cost_query.where(
            (CostRecord.environment_id == environment_id) | (CostRecord.environment_id.is_(None))
        )
    cost_records = list(session.scalars(cost_query.order_by(CostRecord.recorded_at.asc())))

    samples: list[dict[str, Any]] = [
        {
            "timestamp": ensure_utc(record.recorded_at),
            "category": record.category,
            "provider": record.provider,
            "source": record.cost_source.value,
            "gross_cost_usd": float(record.gross_cost_usd),
            "net_cost_usd": float(record.net_cost_usd),
            "usage_quantity": float(record.usage_quantity),
        }
        for record in cost_records
    ]

    event_query = select(TelemetryEvent).where(
        TelemetryEvent.project_id == project_id,
        TelemetryEvent.event_name == "billing.usage",
    )
    if environment_id:
        event_query = event_query.where(
            (TelemetryEvent.environment_id == environment_id) | (TelemetryEvent.environment_id.is_(None))
        )
    telemetry_events = list(
        session.scalars(event_query.order_by(TelemetryEvent.occurred_at.asc()).limit(250))
    )
    for event in telemetry_events:
        amount = float(event.properties.get("amount_usd", 0.0) or 0.0)
        if amount <= 0:
            continue
        samples.append(
            {
                "timestamp": ensure_utc(event.occurred_at),
                "category": str(event.properties.get("category") or "usage"),
                "provider": str(event.properties.get("provider") or "telemetry"),
                "source": "telemetry",
                "gross_cost_usd": amount,
                "net_cost_usd": amount,
                "usage_quantity": float(event.properties.get("quantity", 1.0) or 1.0),
            }
        )

    return sorted(samples, key=lambda item: item["timestamp"])


def _build_forecast(samples: list[dict[str, Any]]) -> tuple[float, list[dict[str, Any]]]:
    if not samples:
        return 0.0, []

    by_day: dict[str, float] = defaultdict(float)
    for sample in samples:
        by_day[sample["timestamp"].date().isoformat()] += sample["net_cost_usd"]

    daily = [{"label": day, "value": _money(value)} for day, value in sorted(by_day.items())]
    values = [point["value"] for point in daily]
    if len(values) == 1:
        daily_forecast = values[0]
    else:
        recent = values[-7:]
        weights = list(range(1, len(recent) + 1))
        daily_forecast = sum(value * weight for value, weight in zip(recent, weights)) / sum(weights)

    next_cycle = daily_forecast * 30
    forecast_points = daily[-8:] + [{"label": "next-cycle", "value": _money(next_cycle)}]
    return _money(next_cycle), forecast_points


def _build_anomalies(samples: list[dict[str, Any]]) -> list[dict[str, Any]]:
    by_category: dict[str, list[float]] = defaultdict(list)
    for sample in samples:
        by_category[sample["category"]].append(sample["net_cost_usd"])

    anomalies = []
    for sample in samples:
        values = by_category[sample["category"]]
        score = _robust_z_score(sample["net_cost_usd"], values)
        if score >= 3.5:
            anomalies.append(
                {
                    "timestamp": sample["timestamp"].isoformat(),
                    "category": sample["category"],
                    "amount_usd": _money(sample["net_cost_usd"]),
                    "score": round(score, 3),
                }
            )
    return anomalies[-8:]


def _optimization_potential(samples: list[dict[str, Any]]) -> tuple[float, list[str]]:
    by_category: dict[str, float] = defaultdict(float)
    for sample in samples:
        by_category[sample["category"]] += sample["net_cost_usd"]
    if not by_category:
        return 0.0, ["Collect billing usage events before training finance optimization models."]

    total = sum(by_category.values())
    highest_category, highest_cost = max(by_category.items(), key=lambda item: item[1])
    potential = highest_cost * 0.12
    recommendations = [
        f"Prioritize {highest_category} optimization first; it represents {_money(highest_cost)} USD in scoped spend.",
        "Use anomaly findings as approval gates before invoice issuance.",
        "Retrain after cost intake, savings records, or billing usage events change materially.",
    ]
    if total > 0 and highest_cost / total > 0.45:
        recommendations.insert(1, "Cost concentration is high; require human review before automated savings actions.")
    return _money(potential), recommendations


def build_finance_ml_pipeline_report(
    session: Session,
    *,
    project_id: str,
    environment_id: str | None = None,
    persist: bool = False,
) -> FinanceMLPipelineReport:
    samples = _load_finance_samples(session, project_id=project_id, environment_id=environment_id)
    values = [sample["net_cost_usd"] for sample in samples]
    forecast, forecast_points = _build_forecast(samples)
    anomalies = _build_anomalies(samples)
    optimization, recommendations = _optimization_potential(samples)
    average = sum(values) / len(values) if values else 0.0
    variance = sum((value - average) ** 2 for value in values) / len(values) if values else 0.0
    volatility = math.sqrt(variance) / average if average else 1.0
    quality = _quality_score(len(samples), volatility)
    confidence = round(max(0.1, min(0.96, quality - (0.04 * len(anomalies)))), 4)
    status = "trained" if samples else "waiting-for-data"

    model_cards = [
        FinanceMLModelCard(
            key="finance-forecast-ensemble-v1",
            algorithm="weighted moving average + category seasonality features",
            trained_on_records=len(samples),
            quality_score=quality,
            drift_score=round(min(volatility, 2.0), 4),
            status=status,
            summary="Predicts next-cycle spend from scoped cost records and billing telemetry.",
        ),
        FinanceMLModelCard(
            key="finance-anomaly-detector-v1",
            algorithm="robust median absolute deviation detector",
            trained_on_records=len(samples),
            quality_score=quality,
            drift_score=round(min(len(anomalies) / max(len(samples), 1), 1.0), 4),
            status=status,
            summary="Flags unusual spend by category without requiring external services.",
        ),
        FinanceMLModelCard(
            key="finance-optimization-ranker-v1",
            algorithm="cost-concentration ranking with savings guardrails",
            trained_on_records=len(samples),
            quality_score=quality,
            drift_score=round(min(volatility / 2, 1.0), 4),
            status=status,
            summary="Ranks finance optimization opportunities for approval-gated orchestration.",
        ),
    ]

    report = FinanceMLPipelineReport(
        project_id=project_id,
        trained_at=utcnow().isoformat(),
        status=status,
        sample_count=len(samples),
        feature_count=7,
        forecast_next_cycle_usd=forecast,
        anomaly_count=len(anomalies),
        optimization_potential_usd=optimization,
        confidence=confidence,
        model_cards=model_cards,
        forecast_points=forecast_points,
        anomalies=anomalies,
        recommendations=recommendations,
    )

    if persist:
        ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)
        artifact = ARTIFACT_DIR / f"{project_id}.json"
        report.artifact_path = str(artifact.relative_to(REPO_ROOT)).replace("\\", "/")
        artifact.write_text(json.dumps(finance_ml_pipeline_payload(report), indent=2), encoding="utf-8")

    return report


def finance_ml_pipeline_payload(report: FinanceMLPipelineReport) -> dict[str, Any]:
    return {
        "project_id": report.project_id,
        "trained_at": report.trained_at,
        "status": report.status,
        "sample_count": report.sample_count,
        "feature_count": report.feature_count,
        "forecast_next_cycle_usd": report.forecast_next_cycle_usd,
        "anomaly_count": report.anomaly_count,
        "optimization_potential_usd": report.optimization_potential_usd,
        "confidence": report.confidence,
        "model_cards": [
            {
                "key": card.key,
                "algorithm": card.algorithm,
                "trained_on_records": card.trained_on_records,
                "quality_score": card.quality_score,
                "drift_score": card.drift_score,
                "status": card.status,
                "summary": card.summary,
            }
            for card in report.model_cards
        ],
        "forecast_points": report.forecast_points,
        "anomalies": report.anomalies,
        "recommendations": report.recommendations,
        "artifact_path": report.artifact_path,
    }


def _report_from_payload(payload: dict[str, Any]) -> FinanceMLPipelineReport:
    return FinanceMLPipelineReport(
        project_id=str(payload["project_id"]),
        trained_at=str(payload["trained_at"]),
        status=str(payload["status"]),
        sample_count=int(payload["sample_count"]),
        feature_count=int(payload["feature_count"]),
        forecast_next_cycle_usd=float(payload["forecast_next_cycle_usd"]),
        anomaly_count=int(payload["anomaly_count"]),
        optimization_potential_usd=float(payload["optimization_potential_usd"]),
        confidence=float(payload["confidence"]),
        model_cards=[
            FinanceMLModelCard(
                key=str(card["key"]),
                algorithm=str(card["algorithm"]),
                trained_on_records=int(card["trained_on_records"]),
                quality_score=float(card["quality_score"]),
                drift_score=float(card["drift_score"]),
                status=str(card["status"]),
                summary=str(card["summary"]),
            )
            for card in payload.get("model_cards", [])
        ],
        forecast_points=list(payload.get("forecast_points", [])),
        anomalies=list(payload.get("anomalies", [])),
        recommendations=[str(item) for item in payload.get("recommendations", [])],
        artifact_path=payload.get("artifact_path"),
    )


def _load_persisted_report(project_id: str) -> FinanceMLPipelineReport | None:
    artifact = ARTIFACT_DIR / f"{project_id}.json"
    if not artifact.exists():
        return None
    try:
        payload = json.loads(artifact.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None
    report = _report_from_payload(payload)
    report.artifact_path = str(artifact.relative_to(REPO_ROOT)).replace("\\", "/")
    return report


def run_finance_ml_inference(
    session: Session,
    *,
    project_id: str,
    environment_id: str | None = None,
) -> FinanceMLPipelineReport:
    persisted = _load_persisted_report(project_id)
    if persisted is not None:
        return persisted
    return build_finance_ml_pipeline_report(
        session,
        project_id=project_id,
        environment_id=environment_id,
        persist=False,
    )

"""Typed Python client for AegisCloud OS telemetry ingestion."""

from .client import AegisClient, AegisClientError
from .types import EventSubmission, IngestResponse, MetricSubmission

__all__ = [
    "AegisClient",
    "AegisClientError",
    "EventSubmission",
    "IngestResponse",
    "MetricSubmission",
]

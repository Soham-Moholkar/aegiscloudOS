"""Typed Python client for AegisCloud OS telemetry ingestion."""

from .client import (
    AegisApiError,
    AegisClient,
    AegisClientError,
    AegisResponseError,
    AegisTransportError,
    RetryableAegisApiError,
    RetryableAegisClientError,
)
from .types import EventSubmission, IngestResponse, MetricSubmission

__all__ = [
    "AegisApiError",
    "AegisClient",
    "AegisClientError",
    "AegisResponseError",
    "AegisTransportError",
    "EventSubmission",
    "IngestResponse",
    "MetricSubmission",
    "RetryableAegisApiError",
    "RetryableAegisClientError",
]

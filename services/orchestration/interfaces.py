"""Orchestration service interfaces."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field

from services.orchestration.models import ApprovalState, RiskLevel


@dataclass(slots=True)
class OrchestrationActionRequest:
    action_type: str
    target_ref: str
    rationale: str
    risk_level: RiskLevel
    approval_state: ApprovalState
    payload: dict[str, object] = field(default_factory=dict)


@dataclass(slots=True)
class OrchestrationPlanResult:
    accepted: bool
    summary: str
    next_steps: list[str]


class ActionPlanner(ABC):
    @abstractmethod
    def plan(self, request: OrchestrationActionRequest) -> OrchestrationPlanResult:
        raise NotImplementedError


class ActionVerifier(ABC):
    @abstractmethod
    def verify(self, evidence: dict[str, object]) -> bool:
        raise NotImplementedError

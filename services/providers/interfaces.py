"""Provider connector interface layer."""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field


@dataclass(slots=True)
class ConnectorActionRequest:
    action_type: str
    target_ref: str
    payload: dict[str, object] = field(default_factory=dict)


@dataclass(slots=True)
class ConnectorValidationResult:
    ok: bool
    detail: str


@dataclass(slots=True)
class ConnectorPlanResult:
    dry_run_supported: bool
    plan_summary: str
    steps: list[str]


class ProviderConnector(ABC):
    connector_key: str

    @abstractmethod
    def list_capabilities(self) -> list[str]:
        raise NotImplementedError

    @abstractmethod
    def validate_configuration(
        self,
        configuration: dict[str, object],
    ) -> ConnectorValidationResult:
        raise NotImplementedError

    @abstractmethod
    def plan_action(self, request: ConnectorActionRequest) -> ConnectorPlanResult:
        raise NotImplementedError

    @abstractmethod
    def dry_run_action(self, request: ConnectorActionRequest) -> dict[str, object]:
        raise NotImplementedError

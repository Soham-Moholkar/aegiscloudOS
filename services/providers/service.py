"""Provider capability services."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from services.providers.models import CapabilityMaturity, ProviderDomainCapability


def register_provider_capability(
    session: Session,
    *,
    tenant_id: str,
    workspace_id: str,
    project_id: str,
    environment_id: str | None,
    provider_name: str,
    domain_name: str,
    capability_key: str,
    capability_type: str,
    maturity: CapabilityMaturity,
    requires_approval: bool,
    supports_dry_run: bool,
    connector_key: str,
    description: str | None = None,
    capability_metadata: dict[str, object] | None = None,
) -> ProviderDomainCapability:
    capability = ProviderDomainCapability(
        tenant_id=tenant_id,
        workspace_id=workspace_id,
        project_id=project_id,
        environment_id=environment_id,
        provider_name=provider_name,
        domain_name=domain_name,
        capability_key=capability_key,
        capability_type=capability_type,
        maturity=maturity,
        requires_approval=requires_approval,
        supports_dry_run=supports_dry_run,
        connector_key=connector_key,
        description=description,
        capability_metadata=capability_metadata or {},
    )
    session.add(capability)
    session.flush()
    return capability


def list_provider_capabilities(
    session: Session, *, project_id: str
) -> list[ProviderDomainCapability]:
    query = (
        select(ProviderDomainCapability)
        .where(ProviderDomainCapability.project_id == project_id)
        .order_by(
            ProviderDomainCapability.provider_name.asc(),
            ProviderDomainCapability.domain_name.asc(),
            ProviderDomainCapability.capability_key.asc(),
        )
    )
    return list(session.scalars(query))

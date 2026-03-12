"""Tenant service helpers."""

from __future__ import annotations

from sqlalchemy import Select, select
from sqlalchemy.orm import Session

from services.tenants.models import Tenant
from services.utils import slugify


def create_tenant(session: Session, *, name: str, slug: str | None = None) -> Tenant:
    tenant_slug = slug or slugify(name)
    existing = session.scalar(select(Tenant).where(Tenant.slug == tenant_slug))
    if existing:
        raise ValueError(f"Tenant slug '{tenant_slug}' already exists.")

    tenant = Tenant(name=name, slug=tenant_slug)
    session.add(tenant)
    session.flush()
    return tenant


def tenant_query(tenant_id: str) -> Select[tuple[Tenant]]:
    return select(Tenant).where(Tenant.id == tenant_id)

"""Workspace service helpers."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from services.utils import slugify
from services.workspaces.models import Workspace


def create_workspace(
    session: Session,
    *,
    tenant_id: str,
    name: str,
    slug: str | None = None,
) -> Workspace:
    workspace_slug = slug or slugify(name)
    existing = session.scalar(
        select(Workspace).where(
            Workspace.tenant_id == tenant_id,
            Workspace.slug == workspace_slug,
        )
    )
    if existing:
        raise ValueError(
            f"Workspace slug '{workspace_slug}' already exists for tenant '{tenant_id}'."
        )

    workspace = Workspace(tenant_id=tenant_id, name=name, slug=workspace_slug)
    session.add(workspace)
    session.flush()
    return workspace

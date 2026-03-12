"""Project stack bootstrapping helpers."""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from services.projects.models import OwnershipMode, Project, ProjectEnvironment
from services.tenants.service import create_tenant
from services.utils import slugify
from services.workspaces.service import create_workspace


@dataclass(slots=True)
class BootstrapResult:
    tenant_id: str
    tenant_slug: str
    workspace_id: str
    workspace_slug: str
    project_id: str
    project_slug: str
    environment_id: str
    environment_slug: str


def bootstrap_project_stack(
    session: Session,
    *,
    tenant_name: str,
    workspace_name: str,
    project_name: str,
    environment_name: str,
    ownership_mode: OwnershipMode,
    provider: str,
    region: str | None,
    tenant_slug: str | None = None,
    workspace_slug: str | None = None,
    project_slug: str | None = None,
    environment_slug: str | None = None,
    project_description: str | None = None,
    is_production: bool = True,
) -> BootstrapResult:
    tenant = create_tenant(session, name=tenant_name, slug=tenant_slug)
    workspace = create_workspace(
        session,
        tenant_id=tenant.id,
        name=workspace_name,
        slug=workspace_slug,
    )

    resolved_project_slug = project_slug or slugify(project_name)
    existing_project = session.scalar(
        select(Project).where(
            Project.workspace_id == workspace.id,
            Project.slug == resolved_project_slug,
        )
    )
    if existing_project:
        raise ValueError(
            f"Project slug '{resolved_project_slug}' already exists in workspace '{workspace.id}'."
        )

    project = Project(
        tenant_id=tenant.id,
        workspace_id=workspace.id,
        name=project_name,
        slug=resolved_project_slug,
        description=project_description,
        ownership_mode=ownership_mode,
    )
    session.add(project)
    session.flush()

    resolved_environment_slug = environment_slug or slugify(environment_name)
    existing_environment = session.scalar(
        select(ProjectEnvironment).where(
            ProjectEnvironment.project_id == project.id,
            ProjectEnvironment.slug == resolved_environment_slug,
        )
    )
    if existing_environment:
        raise ValueError(
            "Environment slug "
            f"'{resolved_environment_slug}' already exists in project '{project.id}'."
        )

    environment = ProjectEnvironment(
        tenant_id=tenant.id,
        workspace_id=workspace.id,
        project_id=project.id,
        name=environment_name,
        slug=resolved_environment_slug,
        provider=provider,
        region=region,
        is_production=is_production,
        ownership_mode=ownership_mode,
    )
    session.add(environment)
    session.flush()

    return BootstrapResult(
        tenant_id=tenant.id,
        tenant_slug=tenant.slug,
        workspace_id=workspace.id,
        workspace_slug=workspace.slug,
        project_id=project.id,
        project_slug=project.slug,
        environment_id=environment.id,
        environment_slug=environment.slug,
    )

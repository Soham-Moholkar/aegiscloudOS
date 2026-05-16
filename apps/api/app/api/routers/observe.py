"""Observability console endpoints."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from services.auth.models import AuthSession
from services.observability.console_service import (
    build_dashboard_detail_payload,
    build_dashboards_payload,
    build_home_payload,
    build_infra_cloud_payload,
    build_infra_kubernetes_payload,
    build_infra_payload,
    build_logs_payload,
    build_map_payload,
    build_map_region_detail_payload,
    build_notebook_detail_payload,
    build_notebooks_payload,
    build_problem_detail_payload,
    build_problems_payload,
    build_processes_payload,
    build_service_detail_payload,
    build_services_payload,
    build_topology_payload,
    build_trace_detail_payload,
    build_traces_payload,
)
from services.observability.service import (
    clone_dashboard,
    create_dashboard,
    create_dashboard_widget,
    delete_dashboard_widget,
    get_dashboard_or_raise,
    get_dashboard_widget_or_raise,
    load_snapshot,
    pin_widget_to_dashboard,
    update_dashboard,
    update_dashboard_widget,
)
from sqlalchemy.orm import Session

from app.api.dependencies import get_db, require_auth_session, require_permission
from app.api.observe_schemas import (
    CreateObserveDashboardRequest,
    CreateObserveDashboardWidgetRequest,
    ObserveDashboardDetailResponse,
    ObserveDashboardsResponse,
    ObserveHomeResponse,
    ObserveInfraCloudResponse,
    ObserveInfraKubernetesResponse,
    ObserveInfraResponse,
    ObserveLogsResponse,
    ObserveMapResponse,
    ObserveMapRegionDetailResponse,
    ObserveNotebookDetailResponse,
    ObserveNotebooksResponse,
    ObserveProblemDetailResponse,
    ObserveProblemsResponse,
    ObserveProcessesResponse,
    ObserveServiceDetailResponse,
    ObserveServicesResponse,
    ObserveTopologyResponse,
    ObserveTraceDetailResponse,
    ObserveTracesResponse,
    PinObserveWidgetRequest,
    UpdateObserveDashboardRequest,
    UpdateObserveDashboardWidgetRequest,
)

router = APIRouter(prefix="/observe", tags=["observe"])


def _snapshot(
    db: Session,
    auth_session: AuthSession,
    *,
    project_id: str | None,
    environment_id: str | None,
    range_key: str | None,
    compare: bool,
    query: str | None = None,
):
    return load_snapshot(
        db,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
        range_key=range_key,
        compare=compare,
        query=query,
    )


def _handle_not_found(error: Exception) -> None:
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=error.args[0] if error.args else "Requested observe entity was not found.",
    ) from error


@router.get(
    "/home",
    response_model=ObserveHomeResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_home(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    q: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveHomeResponse:
    return ObserveHomeResponse(
        **build_home_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
                query=q,
            )
        )
    )


@router.get(
    "/problems",
    response_model=ObserveProblemsResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_problems(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    q: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveProblemsResponse:
    return ObserveProblemsResponse(
        **build_problems_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
                query=q,
            )
        )
    )


@router.get(
    "/problems/{problem_id}",
    response_model=ObserveProblemDetailResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_problem_detail(
    problem_id: str,
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveProblemDetailResponse:
    snapshot = _snapshot(
        db,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
        range_key=range,
        compare=compare,
    )
    try:
        payload = build_problem_detail_payload(snapshot, problem_id)
    except ValueError as error:
        _handle_not_found(error)
    return ObserveProblemDetailResponse(**payload)


@router.get(
    "/services",
    response_model=ObserveServicesResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_services(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveServicesResponse:
    return ObserveServicesResponse(
        **build_services_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
            )
        )
    )


@router.get(
    "/services/{service_id}",
    response_model=ObserveServiceDetailResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_service_detail(
    service_id: str,
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveServiceDetailResponse:
    snapshot = _snapshot(
        db,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
        range_key=range,
        compare=compare,
    )
    try:
        payload = build_service_detail_payload(snapshot, service_id)
    except ValueError as error:
        _handle_not_found(error)
    return ObserveServiceDetailResponse(**payload)


@router.get(
    "/traces",
    response_model=ObserveTracesResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_traces(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveTracesResponse:
    return ObserveTracesResponse(
        **build_traces_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
            )
        )
    )


@router.get(
    "/traces/{trace_id}",
    response_model=ObserveTraceDetailResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_trace_detail(
    trace_id: str,
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveTraceDetailResponse:
    snapshot = _snapshot(
        db,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
        range_key=range,
        compare=compare,
    )
    try:
        payload = build_trace_detail_payload(snapshot, trace_id)
    except ValueError as error:
        _handle_not_found(error)
    return ObserveTraceDetailResponse(**payload)


@router.get(
    "/topology",
    response_model=ObserveTopologyResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_topology(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveTopologyResponse:
    return ObserveTopologyResponse(
        **build_topology_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
            )
        )
    )


@router.get(
    "/processes",
    response_model=ObserveProcessesResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_processes(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveProcessesResponse:
    return ObserveProcessesResponse(
        **build_processes_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
            )
        )
    )


@router.get(
    "/infra",
    response_model=ObserveInfraResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_infra(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveInfraResponse:
    return ObserveInfraResponse(
        **build_infra_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
            )
        )
    )


@router.get(
    "/infra/kubernetes",
    response_model=ObserveInfraKubernetesResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_infra_kubernetes(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveInfraKubernetesResponse:
    return ObserveInfraKubernetesResponse(
        **build_infra_kubernetes_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
            )
        )
    )


@router.get(
    "/infra/cloud",
    response_model=ObserveInfraCloudResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_infra_cloud(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveInfraCloudResponse:
    return ObserveInfraCloudResponse(
        **build_infra_cloud_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
            )
        )
    )


@router.get(
    "/logs",
    response_model=ObserveLogsResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_logs(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    q: str | None = Query(default=None, max_length=120),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveLogsResponse:
    return ObserveLogsResponse(
        **build_logs_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
                query=q,
            )
        )
    )


@router.get(
    "/map",
    response_model=ObserveMapResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_map(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveMapResponse:
    return ObserveMapResponse(
        **build_map_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
            )
        )
    )


@router.get(
    "/map/regions/{region_code}",
    response_model=ObserveMapRegionDetailResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_map_region_detail(
    region_code: str,
    mode: str | None = Query(default=None, pattern="^(user|infra)$"),
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveMapRegionDetailResponse:
    snapshot = _snapshot(
        db,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
        range_key=range,
        compare=compare,
    )
    try:
        payload = build_map_region_detail_payload(snapshot, region_code, mode=mode)
    except ValueError as error:
        _handle_not_found(error)
    return ObserveMapRegionDetailResponse(**payload)


@router.get(
    "/dashboards",
    response_model=ObserveDashboardsResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_dashboards(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveDashboardsResponse:
    return ObserveDashboardsResponse(
        **build_dashboards_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
            )
        )
    )


@router.get(
    "/dashboards/{dashboard_id}",
    response_model=ObserveDashboardDetailResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_dashboard_detail(
    dashboard_id: str,
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveDashboardDetailResponse:
    snapshot = _snapshot(
        db,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
        range_key=range,
        compare=compare,
    )
    try:
        payload = build_dashboard_detail_payload(snapshot, dashboard_id)
    except ValueError as error:
        _handle_not_found(error)
    return ObserveDashboardDetailResponse(**payload)


@router.get(
    "/notebooks",
    response_model=ObserveNotebooksResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_notebooks(
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveNotebooksResponse:
    return ObserveNotebooksResponse(
        **build_notebooks_payload(
            _snapshot(
                db,
                auth_session,
                project_id=project_id,
                environment_id=environment_id,
                range_key=range,
                compare=compare,
            )
        )
    )


@router.get(
    "/notebooks/{notebook_id}",
    response_model=ObserveNotebookDetailResponse,
    dependencies=[Depends(require_permission("portal:read"))],
)
def get_notebook_detail(
    notebook_id: str,
    project_id: str | None = None,
    environment_id: str | None = None,
    range: str | None = Query(default="7d"),
    compare: bool = Query(default=False),
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveNotebookDetailResponse:
    snapshot = _snapshot(
        db,
        auth_session,
        project_id=project_id,
        environment_id=environment_id,
        range_key=range,
        compare=compare,
    )
    try:
        payload = build_notebook_detail_payload(snapshot, notebook_id)
    except ValueError as error:
        _handle_not_found(error)
    return ObserveNotebookDetailResponse(**payload)


@router.post(
    "/dashboards",
    response_model=ObserveDashboardDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("portal:write"))],
)
def post_dashboard(
    payload: CreateObserveDashboardRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveDashboardDetailResponse:
    snapshot = _snapshot(
        db,
        auth_session,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        range_key="7d",
        compare=False,
    )
    dashboard = create_dashboard(
        db,
        auth_session,
        snapshot,
        title=payload.title,
        description=payload.description,
        variables=payload.variables,
        saved_filters=payload.saved_filters,
    )
    db.commit()
    refreshed = _snapshot(
        db,
        auth_session,
        project_id=payload.project_id,
        environment_id=payload.environment_id,
        range_key="7d",
        compare=False,
    )
    return ObserveDashboardDetailResponse(**build_dashboard_detail_payload(refreshed, dashboard.id))


@router.patch(
    "/dashboards/{dashboard_id}",
    response_model=ObserveDashboardDetailResponse,
    dependencies=[Depends(require_permission("portal:write"))],
)
def patch_dashboard(
    dashboard_id: str,
    payload: UpdateObserveDashboardRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveDashboardDetailResponse:
    snapshot = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    try:
        dashboard = get_dashboard_or_raise(snapshot, dashboard_id)
    except ValueError as error:
        _handle_not_found(error)
    update_dashboard(
        db,
        dashboard,
        title=payload.title,
        description=payload.description,
        variables=payload.variables,
        saved_filters=payload.saved_filters,
    )
    db.commit()
    refreshed = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    return ObserveDashboardDetailResponse(**build_dashboard_detail_payload(refreshed, dashboard_id))


@router.post(
    "/dashboards/{dashboard_id}/clone",
    response_model=ObserveDashboardDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("portal:write"))],
)
def post_dashboard_clone(
    dashboard_id: str,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveDashboardDetailResponse:
    snapshot = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    try:
        dashboard = get_dashboard_or_raise(snapshot, dashboard_id)
    except ValueError as error:
        _handle_not_found(error)
    widgets = [item for item in snapshot.widgets if item.dashboard_id == dashboard_id]
    clone = clone_dashboard(db, auth_session, dashboard, widgets)
    db.commit()
    refreshed = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    return ObserveDashboardDetailResponse(**build_dashboard_detail_payload(refreshed, clone.id))


@router.post(
    "/dashboards/{dashboard_id}/widgets",
    response_model=ObserveDashboardDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("portal:write"))],
)
def post_dashboard_widget(
    dashboard_id: str,
    payload: CreateObserveDashboardWidgetRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveDashboardDetailResponse:
    snapshot = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    try:
        dashboard = get_dashboard_or_raise(snapshot, dashboard_id)
    except ValueError as error:
        _handle_not_found(error)
    create_dashboard_widget(
        db,
        dashboard,
        title=payload.title,
        widget_type=payload.widget_type,
        description=payload.description,
        source_app=payload.source_app,
        source_ref=payload.source_ref,
        visualization=payload.visualization,
        grid_x=payload.grid_x,
        grid_y=payload.grid_y,
        grid_w=payload.grid_w,
        grid_h=payload.grid_h,
        query_state=payload.query_state,
        config=payload.config,
    )
    db.commit()
    refreshed = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    return ObserveDashboardDetailResponse(**build_dashboard_detail_payload(refreshed, dashboard_id))


@router.patch(
    "/dashboards/{dashboard_id}/widgets/{widget_id}",
    response_model=ObserveDashboardDetailResponse,
    dependencies=[Depends(require_permission("portal:write"))],
)
def patch_dashboard_widget(
    dashboard_id: str,
    widget_id: str,
    payload: UpdateObserveDashboardWidgetRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveDashboardDetailResponse:
    snapshot = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    try:
        widget = get_dashboard_widget_or_raise(snapshot, dashboard_id, widget_id)
    except ValueError as error:
        _handle_not_found(error)
    update_dashboard_widget(
        db,
        widget,
        title=payload.title,
        description=payload.description,
        visualization=payload.visualization,
        grid_x=payload.grid_x,
        grid_y=payload.grid_y,
        grid_w=payload.grid_w,
        grid_h=payload.grid_h,
        position=payload.position,
        query_state=payload.query_state,
        config=payload.config,
    )
    db.commit()
    refreshed = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    return ObserveDashboardDetailResponse(**build_dashboard_detail_payload(refreshed, dashboard_id))


@router.delete(
    "/dashboards/{dashboard_id}/widgets/{widget_id}",
    response_model=ObserveDashboardDetailResponse,
    dependencies=[Depends(require_permission("portal:write"))],
)
def remove_dashboard_widget(
    dashboard_id: str,
    widget_id: str,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveDashboardDetailResponse:
    snapshot = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    try:
        widget = get_dashboard_widget_or_raise(snapshot, dashboard_id, widget_id)
    except ValueError as error:
        _handle_not_found(error)
    delete_dashboard_widget(db, widget)
    db.commit()
    refreshed = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    return ObserveDashboardDetailResponse(**build_dashboard_detail_payload(refreshed, dashboard_id))


@router.post(
    "/dashboards/{dashboard_id}/pin",
    response_model=ObserveDashboardDetailResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_permission("portal:write"))],
)
def post_pin_widget(
    dashboard_id: str,
    payload: PinObserveWidgetRequest,
    db: Session = Depends(get_db),
    auth_session: AuthSession = Depends(require_auth_session),
) -> ObserveDashboardDetailResponse:
    snapshot = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    try:
        dashboard = get_dashboard_or_raise(snapshot, dashboard_id)
    except ValueError as error:
        _handle_not_found(error)
    pin_widget_to_dashboard(
        db,
        dashboard,
        title=payload.title,
        source_app=payload.source_app,
        source_ref=payload.source_ref,
        visualization=payload.visualization,
        config=payload.config,
    )
    db.commit()
    refreshed = _snapshot(
        db, auth_session, project_id=None, environment_id=None, range_key="7d", compare=False
    )
    return ObserveDashboardDetailResponse(**build_dashboard_detail_payload(refreshed, dashboard_id))

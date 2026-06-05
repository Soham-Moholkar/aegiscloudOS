from __future__ import annotations

from fastapi.testclient import TestClient


def test_observe_routes_and_dashboard_builder_work(client: TestClient) -> None:
    login = client.post(
        "/api/v1/portal-auth/login",
        json={
            "email": "client@acme.demo",
            "password": "demo-client-123",
        },
    )
    assert login.status_code == 201
    session_token = login.json()["session_token"]
    headers = {"X-Session-Token": session_token}

    home = client.get("/api/v1/observe/home", headers=headers)
    assert home.status_code == 200
    home_payload = home.json()
    assert home_payload["title"] == "Home"
    assert home_payload["problems"]
    assert home_payload["services"]

    problems = client.get("/api/v1/observe/problems", headers=headers)
    assert problems.status_code == 200
    problems_payload = problems.json()
    assert problems_payload["triage_lanes"]
    assert problems_payload["impacted_services"]
    assert problems_payload["runbooks"]
    assert problems_payload["automation_queue"]
    problem_id = problems_payload["problems"][0]["id"]

    problem_detail = client.get(f"/api/v1/observe/problems/{problem_id}", headers=headers)
    assert problem_detail.status_code == 200
    assert problem_detail.json()["problem"]["id"] == problem_id

    services = client.get("/api/v1/observe/services", headers=headers)
    assert services.status_code == 200
    services_payload = services.json()
    assert len(services_payload["services"]) >= 2
    assert any(service["throughput"] > 0 for service in services_payload["services"])
    assert any(service["routes"] for service in services_payload["services"])
    service_id = services_payload["services"][0]["id"]

    service_detail = client.get(f"/api/v1/observe/services/{service_id}", headers=headers)
    assert service_detail.status_code == 200
    assert service_detail.json()["service"]["id"] == service_id

    traces = client.get("/api/v1/observe/traces", headers=headers)
    assert traces.status_code == 200
    trace_id = traces.json()["traces"][0]["id"]

    trace_detail = client.get(f"/api/v1/observe/traces/{trace_id}", headers=headers)
    assert trace_detail.status_code == 200
    assert trace_detail.json()["trace"]["id"] == trace_id

    topology = client.get("/api/v1/observe/topology", headers=headers)
    assert topology.status_code == 200
    assert topology.json()["graph"]["nodes"]
    assert topology.json()["graph"]["views"]

    processes = client.get("/api/v1/observe/processes", headers=headers)
    assert processes.status_code == 200
    assert processes.json()["flows"]

    logs = client.get("/api/v1/observe/logs?q=checkout", headers=headers)
    assert logs.status_code == 200
    assert logs.json()["records"]

    infra_kubernetes = client.get("/api/v1/observe/infra/kubernetes", headers=headers)
    assert infra_kubernetes.status_code == 200
    assert infra_kubernetes.json()["quotas"]
    assert len(infra_kubernetes.json()["charts"][0]["points"]) >= 3

    infra_cloud = client.get("/api/v1/observe/infra/cloud", headers=headers)
    assert infra_cloud.status_code == 200
    cloud_payload = infra_cloud.json()
    assert cloud_payload["accounts"]
    assert {"aws", "azure", "gcp", "cloudflare"}.issubset(
        {account["provider"] for account in cloud_payload["accounts"]}
    )

    world_map = client.get("/api/v1/observe/map", headers=headers)
    assert world_map.status_code == 200
    world_map_payload = world_map.json()
    assert len(world_map_payload["summary"]) >= 4
    assert len(world_map_payload["modes"]) == 2
    user_mode = next(mode for mode in world_map_payload["modes"] if mode["key"] == "user")
    assert user_mode["regions"]
    assert any(region["traffic"] > 0 for region in user_mode["regions"])
    assert any(region["code"] == "ap-south-1" for region in user_mode["regions"])
    region_code = user_mode["regions"][0]["code"]
    region_detail = client.get(
        f"/api/v1/observe/map/regions/{region_code}?mode=user",
        headers=headers,
    )
    assert region_detail.status_code == 200
    region_detail_payload = region_detail.json()
    assert region_detail_payload["region"]["code"] == region_code
    assert region_detail_payload["mode"] == "user"
    assert region_detail_payload["summary"]

    dashboards = client.get("/api/v1/observe/dashboards", headers=headers)
    assert dashboards.status_code == 200
    dashboards_payload = dashboards.json()
    assert dashboards_payload["dashboards"]
    seeded_dashboard_id = dashboards_payload["dashboards"][0]["id"]

    seeded_dashboard_detail = client.get(
        f"/api/v1/observe/dashboards/{seeded_dashboard_id}",
        headers=headers,
    )
    assert seeded_dashboard_detail.status_code == 200
    assert seeded_dashboard_detail.json()["dashboard"]["id"] == seeded_dashboard_id

    seeded_notebooks = client.get("/api/v1/observe/notebooks", headers=headers)
    assert seeded_notebooks.status_code == 200
    seeded_notebook_id = seeded_notebooks.json()["notebooks"][0]["id"]

    seeded_notebook_detail = client.get(
        f"/api/v1/observe/notebooks/{seeded_notebook_id}",
        headers=headers,
    )
    assert seeded_notebook_detail.status_code == 200
    assert seeded_notebook_detail.json()["notebook"]["id"] == seeded_notebook_id

    create_dashboard = client.post(
        "/api/v1/observe/dashboards",
        headers=headers,
        json={
            "title": "Observe API board",
            "description": "Created during observe API test.",
        },
    )
    assert create_dashboard.status_code == 201
    dashboard_payload = create_dashboard.json()
    dashboard_id = dashboard_payload["dashboard"]["id"]

    create_widget = client.post(
        f"/api/v1/observe/dashboards/{dashboard_id}/widgets",
        headers=headers,
        json={
            "title": "Latency panel",
            "description": "Created during test.",
            "widget_type": "chart",
            "visualization": "line",
        },
    )
    assert create_widget.status_code == 201
    widget_payload = create_widget.json()
    assert widget_payload["widgets"]
    widget_id = widget_payload["widgets"][0]["id"]

    pin_widget = client.post(
        f"/api/v1/observe/dashboards/{dashboard_id}/pin",
        headers=headers,
        json={
            "title": "Pinned service latency",
            "source_app": "services",
            "source_ref": "service-latency",
            "visualization": "line",
        },
    )
    assert pin_widget.status_code == 201
    assert len(pin_widget.json()["widgets"]) >= 2

    reorder_widget = client.patch(
        f"/api/v1/observe/dashboards/{dashboard_id}/widgets/{widget_id}",
        headers=headers,
        json={"position": 1},
    )
    assert reorder_widget.status_code == 200

    clone_dashboard = client.post(
        f"/api/v1/observe/dashboards/{dashboard_id}/clone",
        headers=headers,
    )
    assert clone_dashboard.status_code == 201
    assert clone_dashboard.json()["dashboard"]["id"] != dashboard_id

    notebooks = client.get("/api/v1/observe/notebooks", headers=headers)
    assert notebooks.status_code == 200
    notebook_id = notebooks.json()["notebooks"][0]["id"]

    notebook_detail = client.get(f"/api/v1/observe/notebooks/{notebook_id}", headers=headers)
    assert notebook_detail.status_code == 200
    assert notebook_detail.json()["notebook"]["id"] == notebook_id

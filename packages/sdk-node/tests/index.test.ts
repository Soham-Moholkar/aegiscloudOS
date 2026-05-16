import { describe, expect, it, vi } from "vitest";

import { createAegisNodeClient } from "../src/index.js";

function createJsonResponse(payload: unknown): Response {
  return {
    ok: true,
    status: 202,
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  } as Response;
}

describe("@aegiscloud/sdk-node", () => {
  it("captures server events, metrics, and usage records", async () => {
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body));
      return createJsonResponse({
        accepted: payload.events.length,
        source: "server",
        project_id: "project_live",
      });
    });

    const client = createAegisNodeClient({
      secretKey: "sk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 3,
      baseUrl: "http://localhost:8100",
      fetcher,
    });

    await client.trackEvent("job.completed", { jobId: "job_123" });
    await client.trackApiLatency("/api/rank", 128, { correlationId: "corr_rank" });
    await client.recordUsage({
      meter: "requests",
      quantity: 3,
      unit: "request",
    });

    expect(fetcher).toHaveBeenCalledOnce();
    const request = fetcher.mock.calls[0]?.[1];
    const headers = request?.headers as Record<string, string>;
    const payload = JSON.parse(String(request?.body));

    expect(headers["X-Aegis-Key"]).toBe("sk_test_live");
    expect(payload.events).toHaveLength(3);
    expect(payload.events[1].event_name).toBe("metric.recorded");
    expect(payload.events[2].event_name).toBe("billing.usage");
  });

  it("builds correlation helpers with predictable headers", () => {
    const client = createAegisNodeClient({
      secretKey: "sk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      defaultEntityContext: {
        serviceName: "ranking-api",
        clusterName: "cluster-a",
      },
    });

    expect(client.createRequestCorrelationId()).toMatch(/^corr_/);
    expect(client.buildCorrelationHeaders("corr_manual")).toEqual({
      "X-Correlation-ID": "corr_manual",
    });
    expect(client.createRequestContext({ requestId: "req_manual" })).toEqual({
      correlationId: expect.stringMatching(/^corr_/),
      requestId: "req_manual",
      sessionId: undefined,
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      environmentId: undefined,
      serviceName: "ranking-api",
      clusterName: "cluster-a",
    });
  });

  it("captures deployment, service-health, and incident signals", async () => {
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body));
      return createJsonResponse({
        accepted: payload.events.length,
        source: "server",
        project_id: "project_live",
      });
    });

    const client = createAegisNodeClient({
      secretKey: "sk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 3,
      fetcher,
    });

    await client.trackServiceHealth({
      serviceName: "checkout-api",
      status: "degraded",
      latencyMs: 420,
      dependencyName: "redis",
      region: "ap-south-1",
      processName: "web.1",
    });
    await client.annotateDeployment({
      deploymentId: "dep_123",
      version: "2026.03.12-2",
      status: "completed",
      environment: "production",
    });
    await client.markIncident({
      incidentId: "inc_4421",
      severity: "high",
      title: "Checkout latency burst",
      status: "opened",
    });

    expect(fetcher).toHaveBeenCalledOnce();
    const payload = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(payload.events.map((event: { event_name: string }) => event.event_name)).toEqual([
      "service.health",
      "deployment.annotation",
      "incident.marker",
    ]);
    expect(payload.events[0].properties).toMatchObject({
      serviceName: "checkout-api",
      region: "ap-south-1",
      processName: "web.1",
    });
  });

  it("drops newest events when the node queue is full and configured to do so", async () => {
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body));
      return createJsonResponse({
        accepted: payload.events.length,
        source: "server",
        project_id: "project_live",
      });
    });

    const client = createAegisNodeClient({
      secretKey: "sk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 10,
      maxQueueSize: 2,
      overflowStrategy: "drop-newest",
      fetcher,
    });

    await client.trackEvent("event.one");
    await client.trackEvent("event.two");
    await client.trackEvent("event.three");
    await client.flush();

    expect(client.getDroppedCount()).toBe(1);
    const payload = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(payload.events.map((event: { event_name: string }) => event.event_name)).toEqual([
      "event.one",
      "event.two",
    ]);
  });

  it("deduplicates concurrent flush calls", async () => {
    let releaseFetch: (() => void) | undefined;
    const fetcher = vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          releaseFetch = () => {
            resolve(
              createJsonResponse({
                accepted: 2,
                source: "server",
                project_id: "project_live",
              }),
            );
          };
        }),
    );

    const client = createAegisNodeClient({
      secretKey: "sk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 10,
      fetcher,
    });

    await client.trackEvent("event.one");
    await client.trackEvent("event.two");

    const firstFlush = client.flush();
    const secondFlush = client.flush();

    releaseFetch?.();

    const [firstResponse, secondResponse] = await Promise.all([firstFlush, secondFlush]);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(firstResponse.accepted).toBe(2);
    expect(secondResponse.accepted).toBe(2);
  });

  it("applies async request context defaults to tracked events", async () => {
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body));
      return createJsonResponse({
        accepted: payload.events.length,
        source: "server",
        project_id: "project_live",
      });
    });

    const client = createAegisNodeClient({
      secretKey: "sk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 10,
      fetcher,
    });

    await client.runWithRequestContext(
      {
        correlationId: "corr_ctx",
        requestId: "req_ctx",
      },
      async () => {
        await client.trackEvent("ctx.event", {}, { flush: true });
      },
    );

    const payload = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(payload.events[0]).toMatchObject({
      event_name: "ctx.event",
      correlation_id: "corr_ctx",
      request_id: "req_ctx",
    });
  });

  it("splits large payloads into multiple requests when maxBatchBytes is small", async () => {
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body));
      return createJsonResponse({
        accepted: payload.events.length,
        source: "server",
        project_id: "project_live",
      });
    });

    const client = createAegisNodeClient({
      secretKey: "sk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 10,
      maxBatchBytes: 64,
      fetcher,
    });

    await client.trackEvent("event.one", { payload: "x".repeat(256) });
    await client.trackEvent("event.two", { payload: "x".repeat(256) });
    await client.flush();

    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("merges default and per-event entity context into tracked events", async () => {
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body));
      return createJsonResponse({
        accepted: payload.events.length,
        source: "server",
        project_id: "project_live",
      });
    });

    const client = createAegisNodeClient({
      secretKey: "sk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 1,
      defaultEntityContext: {
        serviceName: "ranking-api",
        clusterName: "cluster-a",
        entityType: "service",
      },
      fetcher,
    });

    await client.trackEvent(
      "job.completed",
      { jobId: "job_123" },
      { hostName: "host-1", route: "/jobs/123" },
    );

    const payload = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(payload.events[0].properties).toMatchObject({
      jobId: "job_123",
      serviceName: "ranking-api",
      clusterName: "cluster-a",
      entityType: "service",
      hostName: "host-1",
      route: "/jobs/123",
    });
  });
});

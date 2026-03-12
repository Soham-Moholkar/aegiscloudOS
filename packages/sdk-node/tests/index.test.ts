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
    });

    expect(client.createRequestCorrelationId()).toMatch(/^corr_/);
    expect(client.buildCorrelationHeaders("corr_manual")).toEqual({
      "X-Correlation-ID": "corr_manual",
    });
  });
});

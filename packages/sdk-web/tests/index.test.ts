import { afterEach, describe, expect, it, vi } from "vitest";

import { createRouteTracker, initAegisWeb } from "../src/index.js";

function createJsonResponse(payload: unknown): Response {
  return {
    ok: true,
    status: 202,
    json: async () => payload,
    text: async () => JSON.stringify(payload),
  } as Response;
}

describe("@aegiscloud/sdk-web", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("batches page views and custom events", async () => {
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body));
      return createJsonResponse({
        accepted: payload.events.length,
        source: "web",
        project_id: "project_live",
      });
    });

    const client = initAegisWeb({
      publishableKey: "pk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 2,
      baseUrl: "http://localhost:8100",
      fetcher,
    });

    await client.trackPageView("/pricing");
    await client.trackEvent("cta_clicked", { placement: "hero" });

    expect(fetcher).toHaveBeenCalledOnce();
    const request = fetcher.mock.calls[0]?.[1];
    const payload = JSON.parse(String(request?.body));
    expect(payload.events).toHaveLength(2);
    expect(payload.events[0].event_name).toBe("page_view");
    expect(payload.events[1].event_name).toBe("cta_clicked");
  });

  it("retries a failed flush once before succeeding", async () => {
    let attempts = 0;
    const fetcher = vi.fn(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("temporary network failure");
      }

      return createJsonResponse({
        accepted: 1,
        source: "web",
        project_id: "project_live",
      });
    });

    const client = initAegisWeb({
      publishableKey: "pk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 1,
      retry: { retries: 1, delayMs: 0 },
      fetcher,
    });

    await client.trackEvent("signup_started");

    expect(attempts).toBe(2);
    expect(client.getPendingCount()).toBe(0);
  });

  it("deduplicates route tracking callbacks", async () => {
    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body));
      return createJsonResponse({
        accepted: payload.events.length,
        source: "web",
        project_id: "project_live",
      });
    });

    const client = initAegisWeb({
      publishableKey: "pk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 10,
      fetcher,
    });

    let currentRoute = "/pricing";
    const trackRoute = createRouteTracker(client, () => currentRoute, {
      release: "2026.03.11",
    });

    await trackRoute();
    await trackRoute();
    currentRoute = "/sdk";
    await trackRoute();
    await client.flush();

    const payload = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(payload.events).toHaveLength(2);
    expect(payload.events[0].properties.path).toBe("/pricing");
    expect(payload.events[1].properties.path).toBe("/sdk");
  });
});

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
    vi.unstubAllGlobals();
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

  it("captures route performance, browser errors, session summaries, and funnel steps", async () => {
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
      batchSize: 4,
      fetcher,
    });

    await client.trackRoutePerformance({
      route: "/checkout",
      latencyMs: 214,
      navigationType: "push",
      apdexScore: 0.94,
      activeUsers: 12,
    });
    await client.trackBrowserError({
      message: "Failed to hydrate promo rail",
      route: "/checkout",
      source: "react-boundary",
    });
    await client.trackSessionSummary({
      sessionDurationMs: 45_000,
      pageViews: 6,
      customEvents: 4,
    });
    await client.trackFunnelStep({
      funnel: "signup",
      step: "billing",
      status: "completed",
      value: 1,
    });

    expect(fetcher).toHaveBeenCalledOnce();
    const payload = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(payload.events.map((event: { event_name: string }) => event.event_name)).toEqual([
      "web.route_performance",
      "web.browser_error",
      "web.session_summary",
      "web.funnel_step",
    ]);
    expect(payload.events[0].properties).toMatchObject({
      route: "/checkout",
      apdexScore: 0.94,
      activeUsers: 12,
    });
  });

  it("merges default geo context into queued events", async () => {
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
      batchSize: 1,
      defaultGeoContext: {
        region: "ap-south-1",
        countryCode: "IN",
      },
      fetcher,
    });

    await client.trackEvent(
      "checkout.started",
      { checkoutId: "chk_123" },
      { city: "Pune", route: "/checkout" },
    );

    const payload = JSON.parse(String(fetcher.mock.calls[0]?.[1]?.body));
    expect(payload.events[0].properties).toMatchObject({
      checkoutId: "chk_123",
      region: "ap-south-1",
      countryCode: "IN",
      city: "Pune",
      route: "/checkout",
    });
  });

  it("drops newest events when the queue is full and configured to do so", async () => {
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
                source: "web",
                project_id: "project_live",
              }),
            );
          };
        }),
    );

    const client = initAegisWeb({
      publishableKey: "pk_test_live",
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

  it("restores a persisted queue and flushes it later", async () => {
    const storage = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        storage.set(key, value);
      },
      removeItem: (key: string) => {
        storage.delete(key);
      },
    });

    const storageKey = "aegis:test:persisted";
    const seedClient = initAegisWeb({
      publishableKey: "pk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 10,
      persistQueue: true,
      storageKey,
      fetcher: vi.fn(async () =>
        createJsonResponse({
          accepted: 1,
          source: "web",
          project_id: "project_live",
        }),
      ),
    });

    await seedClient.trackEvent("persisted.event");
    expect(storage.get(storageKey)).toContain("persisted.event");

    const fetcher = vi.fn(async (_url: string, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body));
      return createJsonResponse({
        accepted: payload.events.length,
        source: "web",
        project_id: "project_live",
      });
    });

    const restoredClient = initAegisWeb({
      publishableKey: "pk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      batchSize: 10,
      persistQueue: true,
      storageKey,
      fetcher,
    });

    expect(restoredClient.getPendingCount()).toBe(1);
    await restoredClient.flush();

    expect(fetcher).toHaveBeenCalledOnce();
    expect(storage.has(storageKey)).toBe(false);
  });

  it("respects do not track and reports dropped events", async () => {
    vi.stubGlobal("navigator", { doNotTrack: "1" });
    const onDrop = vi.fn();
    const fetcher = vi.fn();

    const client = initAegisWeb({
      publishableKey: "pk_test_live",
      tenantId: "tenant_live",
      workspaceId: "workspace_live",
      projectId: "project_live",
      respectDoNotTrack: true,
      onDrop,
      fetcher,
    });

    await client.trackEvent("suppressed.event");

    expect(client.getPendingCount()).toBe(0);
    expect(client.getDroppedCount()).toBe(1);
    expect(fetcher).not.toHaveBeenCalled();
    expect(onDrop).toHaveBeenCalledWith(
      expect.objectContaining({
        eventName: "suppressed.event",
        reason: "tracking-disabled",
      }),
    );
  });
});

import { describe, expect, it, vi } from "vitest";

import { createAegisAICore, createModelEvent } from "../src/index.js";

describe("@aegiscloud/sdk-ai-core", () => {
  it("creates a normalized model event payload", () => {
    const event = createModelEvent({
      modelProvider: "openai",
      modelName: "gpt-5",
      latencyMs: 182,
      promptVersionTag: "support-v4",
      costEstimateUsd: 0.0042,
      qualityScore: 0.92,
      fallbackReason: "provider-latency-threshold",
      providerComparisonTag: "openai-vs-anthropic",
      cacheMetadata: {
        cacheHit: true,
        cacheLayer: "semantic",
      },
      tokenUsage: {
        inputTokens: 320,
        outputTokens: 120,
        totalTokens: 440,
      },
      toolCalls: [
        {
          toolName: "search",
          latencyMs: 41,
          status: "success",
        },
      ],
    });

    expect(event.eventName).toBe("ai.model.invocation");
    expect(event.properties.modelProvider).toBe("openai");
    expect(event.properties.tokenUsage).toEqual({
      inputTokens: 320,
      outputTokens: 120,
      totalTokens: 440,
    });
    expect(event.properties.qualityScore).toBe(0.92);
    expect(event.properties.cacheMetadata).toEqual({
      cacheHit: true,
      cacheLayer: "semantic",
    });
  });

  it("computes total tokens when only input and output counts are provided", () => {
    const event = createModelEvent({
      modelProvider: "openai",
      modelName: "gpt-5",
      latencyMs: 182,
      tokenUsage: {
        inputTokens: 120,
        outputTokens: 80,
      },
    });

    expect(event.properties.tokenUsage).toEqual({
      inputTokens: 120,
      outputTokens: 80,
      totalTokens: 200,
    });
  });

  it("sends model events through a telemetry sink", async () => {
    const sink = {
      trackEvent: vi.fn(async () => undefined),
    };
    const ai = createAegisAICore(sink);

    await ai.trackModelEvent({
      modelProvider: "openai",
      modelName: "gpt-5",
      latencyMs: 182,
      promptVersionTag: "support-v4",
      qualityScore: 0.95,
    });

    expect(sink.trackEvent).toHaveBeenCalledWith(
      "ai.model.invocation",
      expect.objectContaining({
        modelProvider: "openai",
        modelName: "gpt-5",
        qualityScore: 0.95,
      }),
      expect.objectContaining({}),
    );
  });

  it("preserves request context properties on model events", () => {
    const event = createModelEvent({
      modelProvider: "openai",
      modelName: "gpt-5",
      latencyMs: 182,
      serviceName: "agent-runtime",
      route: "/chat",
      topologyTags: ["llm", "primary"],
    });

    expect(event.properties).toMatchObject({
      serviceName: "agent-runtime",
      route: "/chat",
      topologyTags: ["llm", "primary"],
    });
  });
});

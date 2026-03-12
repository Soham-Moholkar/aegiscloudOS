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
    });

    expect(sink.trackEvent).toHaveBeenCalledWith(
      "ai.model.invocation",
      expect.objectContaining({
        modelProvider: "openai",
        modelName: "gpt-5",
      }),
      expect.objectContaining({}),
    );
  });
});

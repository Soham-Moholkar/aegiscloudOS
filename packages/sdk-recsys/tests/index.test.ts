import { describe, expect, it, vi } from "vitest";

import {
  createAegisRecsys,
  createClickEvent,
  createConversionEvent,
  createImpressionEvent,
} from "../src/index.js";

describe("@aegiscloud/sdk-recsys", () => {
  it("builds impression, click, and conversion event payloads", () => {
    const impression = createImpressionEvent({
      entityId: "item_1",
      rankingVersion: "ranker-v18",
      experimentTag: "exp-a",
      featureFreshnessSeconds: 14,
    });
    const click = createClickEvent({
      entityId: "item_1",
      rankingVersion: "ranker-v18",
    });
    const conversion = createConversionEvent({
      entityId: "item_1",
      rankingVersion: "ranker-v18",
      value: 42,
      currency: "USD",
    });

    expect(impression.eventName).toBe("recsys.impression");
    expect(click.eventName).toBe("recsys.click");
    expect(conversion.properties.value).toBe(42);
  });

  it("emits recsys events through a sink", async () => {
    const sink = {
      trackEvent: vi.fn(async () => undefined),
    };
    const recsys = createAegisRecsys(sink);

    await recsys.trackConversion({
      entityId: "item_1",
      rankingVersion: "ranker-v18",
      value: 42,
      currency: "USD",
    });

    expect(sink.trackEvent).toHaveBeenCalledWith(
      "recsys.conversion",
      expect.objectContaining({
        entityId: "item_1",
        value: 42,
      }),
      expect.objectContaining({}),
    );
  });
});

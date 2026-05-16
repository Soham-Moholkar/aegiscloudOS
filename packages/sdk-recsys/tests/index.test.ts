import { describe, expect, it, vi } from "vitest";

import {
  createAegisRecsys,
  createClickEvent,
  createConversionEvent,
  createExperimentOutcomeEvent,
  createFreshnessEvent,
  createImpressionEvent,
} from "../src/index.js";

describe("@aegiscloud/sdk-recsys", () => {
  it("builds impression, click, and conversion event payloads", () => {
    const impression = createImpressionEvent({
      entityId: "item_1",
      rankingVersion: "ranker-v18",
      experimentTag: "exp-a",
      featureFreshnessSeconds: 14,
      cohortTag: "new-users",
      segment: "fashion",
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
    const freshness = createFreshnessEvent({
      entityId: "item_1",
      rankingVersion: "ranker-v18",
      featureFreshnessSeconds: 14,
      embeddingFreshnessSeconds: 120,
    });
    const experiment = createExperimentOutcomeEvent({
      entityId: "item_1",
      rankingVersion: "ranker-v18",
      upliftPercent: 6.4,
      experimentTag: "exp-a",
    });

    expect(impression.eventName).toBe("recsys.impression");
    expect(click.eventName).toBe("recsys.click");
    expect(conversion.properties.value).toBe(42);
    expect(freshness.properties.embeddingFreshnessSeconds).toBe(120);
    expect(experiment.properties.upliftPercent).toBe(6.4);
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

  it("emits freshness and experiment outcome helpers through a sink", async () => {
    const sink = {
      trackEvent: vi.fn(async () => undefined),
    };
    const recsys = createAegisRecsys(sink);

    await recsys.trackFreshness({
      entityId: "item_1",
      rankingVersion: "ranker-v18",
      featureFreshnessSeconds: 18,
      embeddingFreshnessSeconds: 90,
    });
    await recsys.trackExperimentOutcome({
      entityId: "item_1",
      rankingVersion: "ranker-v18",
      upliftPercent: 7.2,
      experimentTag: "exp-b",
    });

    expect(sink.trackEvent).toHaveBeenNthCalledWith(
      1,
      "recsys.freshness",
      expect.objectContaining({
        featureFreshnessSeconds: 18,
        embeddingFreshnessSeconds: 90,
      }),
      expect.objectContaining({}),
    );
    expect(sink.trackEvent).toHaveBeenNthCalledWith(
      2,
      "recsys.experiment_outcome",
      expect.objectContaining({
        upliftPercent: 7.2,
      }),
      expect.objectContaining({}),
    );
  });

  it("carries request context fields into recsys payloads", () => {
    const conversion = createConversionEvent({
      entityId: "item_1",
      rankingVersion: "ranker-v18",
      value: 42,
      currency: "USD",
      route: "/home",
      countryCode: "IN",
    });

    expect(conversion.properties).toMatchObject({
      entityId: "item_1",
      route: "/home",
      countryCode: "IN",
    });
  });
});

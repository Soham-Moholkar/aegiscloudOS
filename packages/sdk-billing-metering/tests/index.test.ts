import { describe, expect, it, vi } from "vitest";

import {
  createAegisBillingMetering,
  createMeterRecordEvent,
  createUsageEvent,
} from "../src/index.js";

describe("@aegiscloud/sdk-billing-metering", () => {
  it("builds billing usage and meter-record payloads", () => {
    const usage = createUsageEvent({
      meter: "api_calls",
      quantity: 24,
      unit: "request",
      metadata: { mode: "mode_b" },
    });
    const meterRecord = createMeterRecordEvent({
      meter: "gpu_minutes",
      quantity: 90,
      unit: "minute",
      pricingKey: "gpu-standard",
    });

    expect(usage.eventName).toBe("billing.usage");
    expect(usage.properties.mode).toBe("mode_b");
    expect(meterRecord.properties.pricingKey).toBe("gpu-standard");
  });

  it("records billing events through a sink", async () => {
    const sink = {
      trackEvent: vi.fn(async () => undefined),
    };
    const billing = createAegisBillingMetering(sink);

    await billing.recordMeter({
      meter: "gpu_minutes",
      quantity: 90,
      unit: "minute",
      pricingKey: "gpu-standard",
    });

    expect(sink.trackEvent).toHaveBeenCalledWith(
      "billing.meter_recorded",
      expect.objectContaining({
        meter: "gpu_minutes",
        quantity: 90,
      }),
      expect.objectContaining({}),
    );
  });
});

import { describe, expect, it, vi } from "vitest";

import {
  createAegisBillingMetering,
  createBudgetAlertEvent,
  createForecastMarkerEvent,
  createMeterRecordEvent,
  createUsageEvent,
} from "../src/index.js";

describe("@aegiscloud/sdk-billing-metering", () => {
  it("builds billing usage and meter-record payloads", () => {
    const usage = createUsageEvent({
      meter: "api_calls",
      quantity: 24,
      unit: "request",
      category: "api",
      metadata: { mode: "mode_b" },
    });
    const meterRecord = createMeterRecordEvent({
      meter: "gpu_minutes",
      quantity: 90,
      unit: "minute",
      pricingKey: "gpu-standard",
      forecastWindow: "next-30d",
    });
    const budgetAlert = createBudgetAlertEvent({
      budgetName: "monthly-ai",
      thresholdPercent: 80,
      currentSpend: 1240,
      plannedSpend: 1500,
    });
    const forecastMarker = createForecastMarkerEvent({
      forecastName: "month-end",
      forecastWindow: "next-30d",
      estimatedAmount: 1842,
      currency: "USD",
    });

    expect(usage.eventName).toBe("billing.usage");
    expect(usage.properties.category).toBe("api");
    expect(usage.properties.mode).toBe("mode_b");
    expect(meterRecord.properties.pricingKey).toBe("gpu-standard");
    expect(budgetAlert.properties.thresholdPercent).toBe(80);
    expect(forecastMarker.properties.forecastWindow).toBe("next-30d");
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

  it("records budget alerts and forecast markers through a sink", async () => {
    const sink = {
      trackEvent: vi.fn(async () => undefined),
    };
    const billing = createAegisBillingMetering(sink);

    await billing.recordBudgetAlert({
      budgetName: "monthly-ai",
      thresholdPercent: 80,
      currentSpend: 1240,
    });
    await billing.recordForecastMarker({
      forecastName: "month-end",
      forecastWindow: "next-30d",
      estimatedAmount: 1842,
      currency: "USD",
    });

    expect(sink.trackEvent).toHaveBeenNthCalledWith(
      1,
      "billing.budget_alert",
      expect.objectContaining({
        budgetName: "monthly-ai",
        thresholdPercent: 80,
      }),
      expect.objectContaining({}),
    );
    expect(sink.trackEvent).toHaveBeenNthCalledWith(
      2,
      "billing.forecast_marker",
      expect.objectContaining({
        forecastWindow: "next-30d",
        estimatedAmount: 1842,
      }),
      expect.objectContaining({}),
    );
  });

  it("carries request context fields into billing payloads", () => {
    const usage = createUsageEvent({
      meter: "api_calls",
      quantity: 24,
      unit: "request",
      serviceName: "billing-worker",
      providerRegion: "aws-ap-south-1",
    });

    expect(usage.properties).toMatchObject({
      meter: "api_calls",
      serviceName: "billing-worker",
      providerRegion: "aws-ap-south-1",
    });
  });
});

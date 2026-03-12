import { billingMeterRecordSchema, billingUsageEventSchema } from "@aegiscloud/contracts";
import type {
  BillingMeterRecordInput,
  BillingUsageInput,
  JsonObject,
  TelemetryEventOptions,
  TelemetrySink,
} from "@aegiscloud/shared-types";

export interface PreparedBillingEvent {
  eventName: "billing.usage" | "billing.meter_recorded";
  properties: JsonObject;
  options: TelemetryEventOptions;
}

function buildBillingOptions(input: BillingUsageInput | BillingMeterRecordInput): TelemetryEventOptions {
  return {
    occurredAt: input.occurredAt,
    correlationId: input.correlationId,
    requestId: input.requestId,
    sessionId: input.sessionId,
  };
}

export function createUsageEvent(input: BillingUsageInput): PreparedBillingEvent {
  const event = billingUsageEventSchema.parse(input);
  return {
    eventName: "billing.usage",
    properties: {
      meter: event.meter,
      quantity: event.quantity,
      unit: event.unit,
      modeAwareKind: event.modeAwareKind,
      ...event.metadata,
    },
    options: buildBillingOptions(event),
  };
}

export function createMeterRecordEvent(input: BillingMeterRecordInput): PreparedBillingEvent {
  const event = billingMeterRecordSchema.parse(input);
  return {
    eventName: "billing.meter_recorded",
    properties: {
      meter: event.meter,
      quantity: event.quantity,
      unit: event.unit,
      modeAwareKind: event.modeAwareKind,
      ...(event.pricingKey ? { pricingKey: event.pricingKey } : {}),
      ...event.metadata,
    },
    options: buildBillingOptions(event),
  };
}

export class AegisBillingMetering {
  constructor(private readonly sink: TelemetrySink) {}

  async recordUsage(input: BillingUsageInput): Promise<void> {
    const event = createUsageEvent(input);
    await this.sink.trackEvent(event.eventName, event.properties, event.options);
  }

  async recordMeter(input: BillingMeterRecordInput): Promise<void> {
    const event = createMeterRecordEvent(input);
    await this.sink.trackEvent(event.eventName, event.properties, event.options);
  }
}

export function createAegisBillingMetering(sink: TelemetrySink): AegisBillingMetering {
  return new AegisBillingMetering(sink);
}

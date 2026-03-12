import {
  billingMeterRecordSchema,
  billingUsageEventSchema,
  budgetEventSchema,
  forecastMarkerSchema,
} from "@aegiscloud/contracts";
import type {
  BillingMeterRecordInput,
  BillingUsageInput,
  BudgetEventInput,
  ForecastMarkerInput,
  JsonObject,
  TelemetryEventOptions,
  TelemetrySink,
} from "@aegiscloud/shared-types";

export interface PreparedBillingEvent {
  eventName:
    | "billing.usage"
    | "billing.meter_recorded"
    | "billing.budget_alert"
    | "billing.forecast_marker";
  properties: JsonObject;
  options: TelemetryEventOptions;
}

function buildBillingOptions(
  input: BillingUsageInput | BillingMeterRecordInput | BudgetEventInput | ForecastMarkerInput,
): TelemetryEventOptions {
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
      ...(event.category ? { category: event.category } : {}),
      ...(event.budgetName ? { budgetName: event.budgetName } : {}),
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
      ...(event.category ? { category: event.category } : {}),
      ...(event.forecastWindow ? { forecastWindow: event.forecastWindow } : {}),
      ...event.metadata,
    },
    options: buildBillingOptions(event),
  };
}

export function createBudgetAlertEvent(input: BudgetEventInput): PreparedBillingEvent {
  const event = budgetEventSchema.parse(input);
  return {
    eventName: "billing.budget_alert",
    properties: {
      budgetName: event.budgetName,
      thresholdPercent: event.thresholdPercent,
      currentSpend: event.currentSpend,
      ...(event.plannedSpend !== undefined ? { plannedSpend: event.plannedSpend } : {}),
      ...event.metadata,
    },
    options: buildBillingOptions(event),
  };
}

export function createForecastMarkerEvent(input: ForecastMarkerInput): PreparedBillingEvent {
  const event = forecastMarkerSchema.parse(input);
  return {
    eventName: "billing.forecast_marker",
    properties: {
      forecastName: event.forecastName,
      forecastWindow: event.forecastWindow,
      estimatedAmount: event.estimatedAmount,
      ...(event.currency ? { currency: event.currency } : {}),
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

  async recordBudgetAlert(input: BudgetEventInput): Promise<void> {
    const event = createBudgetAlertEvent(input);
    await this.sink.trackEvent(event.eventName, event.properties, event.options);
  }

  async recordForecastMarker(input: ForecastMarkerInput): Promise<void> {
    const event = createForecastMarkerEvent(input);
    await this.sink.trackEvent(event.eventName, event.properties, event.options);
  }
}

export function createAegisBillingMetering(sink: TelemetrySink): AegisBillingMetering {
  return new AegisBillingMetering(sink);
}

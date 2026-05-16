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
  RequestContext,
  TelemetryEventOptions,
  TelemetrySink,
} from "@aegiscloud/shared-types";

const CONTEXT_PROPERTY_KEYS = [
  "region",
  "countryCode",
  "city",
  "latitude",
  "longitude",
  "providerRegion",
  "entityType",
  "entityId",
  "parentEntityId",
  "serviceName",
  "processName",
  "hostName",
  "clusterName",
  "route",
  "topologyTags",
] as const;

function mergeContextIntoProperties(
  base: JsonObject,
  context?: Partial<RequestContext>,
): JsonObject {
  const contextProperties: JsonObject = {};
  if (context) {
    for (const key of CONTEXT_PROPERTY_KEYS) {
      const value = context[key];
      if (value !== undefined) {
        contextProperties[key] = value;
      }
    }
  }

  return {
    ...contextProperties,
    ...base,
  };
}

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
    properties: mergeContextIntoProperties(
      {
        meter: event.meter,
        quantity: event.quantity,
        unit: event.unit,
        modeAwareKind: event.modeAwareKind,
        ...(event.category ? { category: event.category } : {}),
        ...(event.budgetName ? { budgetName: event.budgetName } : {}),
        ...event.metadata,
      },
      input,
    ),
    options: buildBillingOptions(event),
  };
}

export function createMeterRecordEvent(input: BillingMeterRecordInput): PreparedBillingEvent {
  const event = billingMeterRecordSchema.parse(input);
  return {
    eventName: "billing.meter_recorded",
    properties: mergeContextIntoProperties(
      {
        meter: event.meter,
        quantity: event.quantity,
        unit: event.unit,
        modeAwareKind: event.modeAwareKind,
        ...(event.pricingKey ? { pricingKey: event.pricingKey } : {}),
        ...(event.category ? { category: event.category } : {}),
        ...(event.forecastWindow ? { forecastWindow: event.forecastWindow } : {}),
        ...event.metadata,
      },
      input,
    ),
    options: buildBillingOptions(event),
  };
}

export function createBudgetAlertEvent(input: BudgetEventInput): PreparedBillingEvent {
  const event = budgetEventSchema.parse(input);
  return {
    eventName: "billing.budget_alert",
    properties: mergeContextIntoProperties(
      {
        budgetName: event.budgetName,
        thresholdPercent: event.thresholdPercent,
        currentSpend: event.currentSpend,
        ...(event.plannedSpend !== undefined ? { plannedSpend: event.plannedSpend } : {}),
        ...event.metadata,
      },
      input,
    ),
    options: buildBillingOptions(event),
  };
}

export function createForecastMarkerEvent(input: ForecastMarkerInput): PreparedBillingEvent {
  const event = forecastMarkerSchema.parse(input);
  return {
    eventName: "billing.forecast_marker",
    properties: mergeContextIntoProperties(
      {
        forecastName: event.forecastName,
        forecastWindow: event.forecastWindow,
        estimatedAmount: event.estimatedAmount,
        ...(event.currency ? { currency: event.currency } : {}),
        ...event.metadata,
      },
      input,
    ),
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

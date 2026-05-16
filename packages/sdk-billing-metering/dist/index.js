import { billingMeterRecordSchema, billingUsageEventSchema, budgetEventSchema, forecastMarkerSchema, } from "@aegiscloud/contracts";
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
];
function mergeContextIntoProperties(base, context) {
    const contextProperties = {};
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
function buildBillingOptions(input) {
    return {
        occurredAt: input.occurredAt,
        correlationId: input.correlationId,
        requestId: input.requestId,
        sessionId: input.sessionId,
    };
}
export function createUsageEvent(input) {
    const event = billingUsageEventSchema.parse(input);
    return {
        eventName: "billing.usage",
        properties: mergeContextIntoProperties({
            meter: event.meter,
            quantity: event.quantity,
            unit: event.unit,
            modeAwareKind: event.modeAwareKind,
            ...(event.category ? { category: event.category } : {}),
            ...(event.budgetName ? { budgetName: event.budgetName } : {}),
            ...event.metadata,
        }, input),
        options: buildBillingOptions(event),
    };
}
export function createMeterRecordEvent(input) {
    const event = billingMeterRecordSchema.parse(input);
    return {
        eventName: "billing.meter_recorded",
        properties: mergeContextIntoProperties({
            meter: event.meter,
            quantity: event.quantity,
            unit: event.unit,
            modeAwareKind: event.modeAwareKind,
            ...(event.pricingKey ? { pricingKey: event.pricingKey } : {}),
            ...(event.category ? { category: event.category } : {}),
            ...(event.forecastWindow ? { forecastWindow: event.forecastWindow } : {}),
            ...event.metadata,
        }, input),
        options: buildBillingOptions(event),
    };
}
export function createBudgetAlertEvent(input) {
    const event = budgetEventSchema.parse(input);
    return {
        eventName: "billing.budget_alert",
        properties: mergeContextIntoProperties({
            budgetName: event.budgetName,
            thresholdPercent: event.thresholdPercent,
            currentSpend: event.currentSpend,
            ...(event.plannedSpend !== undefined ? { plannedSpend: event.plannedSpend } : {}),
            ...event.metadata,
        }, input),
        options: buildBillingOptions(event),
    };
}
export function createForecastMarkerEvent(input) {
    const event = forecastMarkerSchema.parse(input);
    return {
        eventName: "billing.forecast_marker",
        properties: mergeContextIntoProperties({
            forecastName: event.forecastName,
            forecastWindow: event.forecastWindow,
            estimatedAmount: event.estimatedAmount,
            ...(event.currency ? { currency: event.currency } : {}),
            ...event.metadata,
        }, input),
        options: buildBillingOptions(event),
    };
}
export class AegisBillingMetering {
    sink;
    constructor(sink) {
        this.sink = sink;
    }
    async recordUsage(input) {
        const event = createUsageEvent(input);
        await this.sink.trackEvent(event.eventName, event.properties, event.options);
    }
    async recordMeter(input) {
        const event = createMeterRecordEvent(input);
        await this.sink.trackEvent(event.eventName, event.properties, event.options);
    }
    async recordBudgetAlert(input) {
        const event = createBudgetAlertEvent(input);
        await this.sink.trackEvent(event.eventName, event.properties, event.options);
    }
    async recordForecastMarker(input) {
        const event = createForecastMarkerEvent(input);
        await this.sink.trackEvent(event.eventName, event.properties, event.options);
    }
}
export function createAegisBillingMetering(sink) {
    return new AegisBillingMetering(sink);
}
//# sourceMappingURL=index.js.map
import { billingMeterRecordSchema, billingUsageEventSchema } from "@aegiscloud/contracts";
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
export function createMeterRecordEvent(input) {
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
}
export function createAegisBillingMetering(sink) {
    return new AegisBillingMetering(sink);
}
//# sourceMappingURL=index.js.map
import type { BillingMeterRecordInput, BillingUsageInput, JsonObject, TelemetryEventOptions, TelemetrySink } from "@aegiscloud/shared-types";
export interface PreparedBillingEvent {
    eventName: "billing.usage" | "billing.meter_recorded";
    properties: JsonObject;
    options: TelemetryEventOptions;
}
export declare function createUsageEvent(input: BillingUsageInput): PreparedBillingEvent;
export declare function createMeterRecordEvent(input: BillingMeterRecordInput): PreparedBillingEvent;
export declare class AegisBillingMetering {
    private readonly sink;
    constructor(sink: TelemetrySink);
    recordUsage(input: BillingUsageInput): Promise<void>;
    recordMeter(input: BillingMeterRecordInput): Promise<void>;
}
export declare function createAegisBillingMetering(sink: TelemetrySink): AegisBillingMetering;
//# sourceMappingURL=index.d.ts.map
import type { BillingMeterRecordInput, BillingUsageInput, BudgetEventInput, ForecastMarkerInput, JsonObject, TelemetryEventOptions, TelemetrySink } from "@aegiscloud/shared-types";
export interface PreparedBillingEvent {
    eventName: "billing.usage" | "billing.meter_recorded" | "billing.budget_alert" | "billing.forecast_marker";
    properties: JsonObject;
    options: TelemetryEventOptions;
}
export declare function createUsageEvent(input: BillingUsageInput): PreparedBillingEvent;
export declare function createMeterRecordEvent(input: BillingMeterRecordInput): PreparedBillingEvent;
export declare function createBudgetAlertEvent(input: BudgetEventInput): PreparedBillingEvent;
export declare function createForecastMarkerEvent(input: ForecastMarkerInput): PreparedBillingEvent;
export declare class AegisBillingMetering {
    private readonly sink;
    constructor(sink: TelemetrySink);
    recordUsage(input: BillingUsageInput): Promise<void>;
    recordMeter(input: BillingMeterRecordInput): Promise<void>;
    recordBudgetAlert(input: BudgetEventInput): Promise<void>;
    recordForecastMarker(input: ForecastMarkerInput): Promise<void>;
}
export declare function createAegisBillingMetering(sink: TelemetrySink): AegisBillingMetering;
//# sourceMappingURL=index.d.ts.map
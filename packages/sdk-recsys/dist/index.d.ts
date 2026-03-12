import type { ConversionEventInput, JsonObject, RecsysEventInput, TelemetryEventOptions, TelemetrySink } from "@aegiscloud/shared-types";
export interface PreparedRecsysEvent {
    eventName: "recsys.impression" | "recsys.click" | "recsys.conversion";
    properties: JsonObject;
    options: TelemetryEventOptions;
}
export declare function createImpressionEvent(input: RecsysEventInput): PreparedRecsysEvent;
export declare function createClickEvent(input: RecsysEventInput): PreparedRecsysEvent;
export declare function createConversionEvent(input: ConversionEventInput): PreparedRecsysEvent;
export declare class AegisRecsys {
    private readonly sink;
    constructor(sink: TelemetrySink);
    trackImpression(input: RecsysEventInput): Promise<void>;
    trackClick(input: RecsysEventInput): Promise<void>;
    trackConversion(input: ConversionEventInput): Promise<void>;
}
export declare function createAegisRecsys(sink: TelemetrySink): AegisRecsys;
//# sourceMappingURL=index.d.ts.map
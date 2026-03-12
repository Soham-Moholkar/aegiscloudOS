import type { ConversionEventInput, JsonObject, RecsysEventInput, TelemetryEventOptions, TelemetrySink } from "@aegiscloud/shared-types";
export interface PreparedRecsysEvent {
    eventName: "recsys.impression" | "recsys.click" | "recsys.conversion" | "recsys.freshness" | "recsys.experiment_outcome";
    properties: JsonObject;
    options: TelemetryEventOptions;
}
export interface RecsysFreshnessInput extends RecsysEventInput {
    featureFreshnessSeconds: number;
    embeddingFreshnessSeconds?: number;
}
export interface RecsysExperimentOutcomeInput extends RecsysEventInput {
    upliftPercent: number;
}
export declare function createImpressionEvent(input: RecsysEventInput): PreparedRecsysEvent;
export declare function createClickEvent(input: RecsysEventInput): PreparedRecsysEvent;
export declare function createConversionEvent(input: ConversionEventInput): PreparedRecsysEvent;
export declare function createFreshnessEvent(input: RecsysFreshnessInput): PreparedRecsysEvent;
export declare function createExperimentOutcomeEvent(input: RecsysExperimentOutcomeInput): PreparedRecsysEvent;
export declare class AegisRecsys {
    private readonly sink;
    constructor(sink: TelemetrySink);
    trackImpression(input: RecsysEventInput): Promise<void>;
    trackClick(input: RecsysEventInput): Promise<void>;
    trackConversion(input: ConversionEventInput): Promise<void>;
    trackFreshness(input: RecsysFreshnessInput): Promise<void>;
    trackExperimentOutcome(input: RecsysExperimentOutcomeInput): Promise<void>;
}
export declare function createAegisRecsys(sink: TelemetrySink): AegisRecsys;
//# sourceMappingURL=index.d.ts.map
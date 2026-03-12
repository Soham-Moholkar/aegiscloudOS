import type { AICoreEventInput, JsonObject, TelemetryEventOptions, TelemetrySink } from "@aegiscloud/shared-types";
export interface PreparedAICoreEvent {
    eventName: "ai.model.invocation";
    properties: JsonObject;
    options: TelemetryEventOptions;
}
export declare function createModelEvent(input: AICoreEventInput): PreparedAICoreEvent;
export declare class AegisAICore {
    private readonly sink;
    constructor(sink: TelemetrySink);
    trackModelEvent(input: AICoreEventInput): Promise<void>;
}
export declare function createAegisAICore(sink: TelemetrySink): AegisAICore;
//# sourceMappingURL=index.d.ts.map
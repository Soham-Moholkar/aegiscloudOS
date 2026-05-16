import { aiCoreEventSchema } from "@aegiscloud/contracts";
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
export function createModelEvent(input) {
    const event = aiCoreEventSchema.parse(input);
    const properties = mergeContextIntoProperties({
        modelProvider: event.modelProvider,
        modelName: event.modelName,
        latencyMs: event.latencyMs,
        ...event.metadata,
    }, input);
    if (event.promptVersionTag) {
        properties.promptVersionTag = event.promptVersionTag;
    }
    if (event.costEstimateUsd !== undefined) {
        properties.costEstimateUsd = event.costEstimateUsd;
    }
    if (event.qualityScore !== undefined) {
        properties.qualityScore = event.qualityScore;
    }
    if (event.fallbackReason) {
        properties.fallbackReason = event.fallbackReason;
    }
    if (event.providerComparisonTag) {
        properties.providerComparisonTag = event.providerComparisonTag;
    }
    if (event.cacheMetadata && Object.keys(event.cacheMetadata).length > 0) {
        properties.cacheMetadata = event.cacheMetadata;
    }
    if (event.tokenUsage) {
        const totalTokens = event.tokenUsage.totalTokens ?? event.tokenUsage.inputTokens + event.tokenUsage.outputTokens;
        properties.tokenUsage = {
            inputTokens: event.tokenUsage.inputTokens,
            outputTokens: event.tokenUsage.outputTokens,
            totalTokens,
        };
    }
    if (event.toolCalls.length > 0) {
        properties.toolCalls = event.toolCalls.map((toolCall) => ({
            toolName: toolCall.toolName,
            ...(toolCall.latencyMs !== undefined ? { latencyMs: toolCall.latencyMs } : {}),
            ...(toolCall.status ? { status: toolCall.status } : {}),
            ...(Object.keys(toolCall.metadata).length > 0 ? { metadata: toolCall.metadata } : {}),
        }));
    }
    return {
        eventName: "ai.model.invocation",
        properties,
        options: {
            occurredAt: event.occurredAt,
            correlationId: event.correlationId,
            requestId: event.requestId,
            sessionId: event.sessionId,
        },
    };
}
export class AegisAICore {
    sink;
    constructor(sink) {
        this.sink = sink;
    }
    async trackModelEvent(input) {
        const event = createModelEvent(input);
        await this.sink.trackEvent(event.eventName, event.properties, event.options);
    }
}
export function createAegisAICore(sink) {
    return new AegisAICore(sink);
}
//# sourceMappingURL=index.js.map
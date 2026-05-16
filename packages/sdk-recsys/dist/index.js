import { conversionEventSchema, recsysEventSchema } from "@aegiscloud/contracts";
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
function buildBaseProperties(input, parsedEvent) {
    const properties = mergeContextIntoProperties({
        entityId: parsedEvent.entityId,
        rankingVersion: parsedEvent.rankingVersion,
        ...parsedEvent.metadata,
    }, input);
    if (parsedEvent.experimentTag) {
        properties.experimentTag = parsedEvent.experimentTag;
    }
    if (parsedEvent.cohortTag) {
        properties.cohortTag = parsedEvent.cohortTag;
    }
    if (parsedEvent.segment) {
        properties.segment = parsedEvent.segment;
    }
    if (parsedEvent.featureFreshnessSeconds !== undefined) {
        properties.featureFreshnessSeconds = parsedEvent.featureFreshnessSeconds;
    }
    if (parsedEvent.embeddingFreshnessSeconds !== undefined) {
        properties.embeddingFreshnessSeconds = parsedEvent.embeddingFreshnessSeconds;
    }
    if (parsedEvent.upliftPercent !== undefined) {
        properties.upliftPercent = parsedEvent.upliftPercent;
    }
    return properties;
}
function buildOptions(input) {
    return {
        occurredAt: input.occurredAt,
        correlationId: input.correlationId,
        requestId: input.requestId,
        sessionId: input.sessionId,
    };
}
export function createImpressionEvent(input) {
    const event = recsysEventSchema.parse(input);
    return {
        eventName: "recsys.impression",
        properties: buildBaseProperties(input, event),
        options: buildOptions(event),
    };
}
export function createClickEvent(input) {
    const event = recsysEventSchema.parse(input);
    return {
        eventName: "recsys.click",
        properties: buildBaseProperties(input, event),
        options: buildOptions(event),
    };
}
export function createConversionEvent(input) {
    const event = conversionEventSchema.parse(input);
    return {
        eventName: "recsys.conversion",
        properties: {
            ...buildBaseProperties(input, event),
            value: event.value,
            ...(event.currency ? { currency: event.currency } : {}),
        },
        options: buildOptions(event),
    };
}
export function createFreshnessEvent(input) {
    const event = recsysEventSchema.parse(input);
    if (event.featureFreshnessSeconds === undefined) {
        throw new Error("featureFreshnessSeconds is required for freshness events.");
    }
    return {
        eventName: "recsys.freshness",
        properties: buildBaseProperties(input, event),
        options: buildOptions(event),
    };
}
export function createExperimentOutcomeEvent(input) {
    const event = recsysEventSchema.parse(input);
    if (event.upliftPercent === undefined) {
        throw new Error("upliftPercent is required for experiment outcome events.");
    }
    return {
        eventName: "recsys.experiment_outcome",
        properties: buildBaseProperties(input, event),
        options: buildOptions(event),
    };
}
export class AegisRecsys {
    sink;
    constructor(sink) {
        this.sink = sink;
    }
    async trackImpression(input) {
        const event = createImpressionEvent(input);
        await this.sink.trackEvent(event.eventName, event.properties, event.options);
    }
    async trackClick(input) {
        const event = createClickEvent(input);
        await this.sink.trackEvent(event.eventName, event.properties, event.options);
    }
    async trackConversion(input) {
        const event = createConversionEvent(input);
        await this.sink.trackEvent(event.eventName, event.properties, event.options);
    }
    async trackFreshness(input) {
        const event = createFreshnessEvent(input);
        await this.sink.trackEvent(event.eventName, event.properties, event.options);
    }
    async trackExperimentOutcome(input) {
        const event = createExperimentOutcomeEvent(input);
        await this.sink.trackEvent(event.eventName, event.properties, event.options);
    }
}
export function createAegisRecsys(sink) {
    return new AegisRecsys(sink);
}
//# sourceMappingURL=index.js.map
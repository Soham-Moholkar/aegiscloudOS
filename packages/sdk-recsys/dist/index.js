import { conversionEventSchema, recsysEventSchema } from "@aegiscloud/contracts";
function buildBaseProperties(input) {
    const properties = {
        entityId: input.entityId,
        rankingVersion: input.rankingVersion,
        ...input.metadata,
    };
    if (input.experimentTag) {
        properties.experimentTag = input.experimentTag;
    }
    if (input.cohortTag) {
        properties.cohortTag = input.cohortTag;
    }
    if (input.segment) {
        properties.segment = input.segment;
    }
    if (input.featureFreshnessSeconds !== undefined) {
        properties.featureFreshnessSeconds = input.featureFreshnessSeconds;
    }
    if (input.embeddingFreshnessSeconds !== undefined) {
        properties.embeddingFreshnessSeconds = input.embeddingFreshnessSeconds;
    }
    if (input.upliftPercent !== undefined) {
        properties.upliftPercent = input.upliftPercent;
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
        properties: buildBaseProperties(event),
        options: buildOptions(event),
    };
}
export function createClickEvent(input) {
    const event = recsysEventSchema.parse(input);
    return {
        eventName: "recsys.click",
        properties: buildBaseProperties(event),
        options: buildOptions(event),
    };
}
export function createConversionEvent(input) {
    const event = conversionEventSchema.parse(input);
    return {
        eventName: "recsys.conversion",
        properties: {
            ...buildBaseProperties(event),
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
        properties: buildBaseProperties(event),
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
        properties: buildBaseProperties(event),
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
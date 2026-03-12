import { conversionEventSchema, recsysEventSchema } from "@aegiscloud/contracts";
import type {
  ConversionEventInput,
  JsonObject,
  RecsysEventInput,
  TelemetryEventOptions,
  TelemetrySink,
} from "@aegiscloud/shared-types";

export interface PreparedRecsysEvent {
  eventName:
    | "recsys.impression"
    | "recsys.click"
    | "recsys.conversion"
    | "recsys.freshness"
    | "recsys.experiment_outcome";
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

function buildBaseProperties(input: RecsysEventInput): JsonObject {
  const properties: JsonObject = {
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

function buildOptions(input: RecsysEventInput): TelemetryEventOptions {
  return {
    occurredAt: input.occurredAt,
    correlationId: input.correlationId,
    requestId: input.requestId,
    sessionId: input.sessionId,
  };
}

export function createImpressionEvent(input: RecsysEventInput): PreparedRecsysEvent {
  const event = recsysEventSchema.parse(input);
  return {
    eventName: "recsys.impression",
    properties: buildBaseProperties(event),
    options: buildOptions(event),
  };
}

export function createClickEvent(input: RecsysEventInput): PreparedRecsysEvent {
  const event = recsysEventSchema.parse(input);
  return {
    eventName: "recsys.click",
    properties: buildBaseProperties(event),
    options: buildOptions(event),
  };
}

export function createConversionEvent(input: ConversionEventInput): PreparedRecsysEvent {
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

export function createFreshnessEvent(input: RecsysFreshnessInput): PreparedRecsysEvent {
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

export function createExperimentOutcomeEvent(
  input: RecsysExperimentOutcomeInput,
): PreparedRecsysEvent {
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
  constructor(private readonly sink: TelemetrySink) {}

  async trackImpression(input: RecsysEventInput): Promise<void> {
    const event = createImpressionEvent(input);
    await this.sink.trackEvent(event.eventName, event.properties, event.options);
  }

  async trackClick(input: RecsysEventInput): Promise<void> {
    const event = createClickEvent(input);
    await this.sink.trackEvent(event.eventName, event.properties, event.options);
  }

  async trackConversion(input: ConversionEventInput): Promise<void> {
    const event = createConversionEvent(input);
    await this.sink.trackEvent(event.eventName, event.properties, event.options);
  }

  async trackFreshness(input: RecsysFreshnessInput): Promise<void> {
    const event = createFreshnessEvent(input);
    await this.sink.trackEvent(event.eventName, event.properties, event.options);
  }

  async trackExperimentOutcome(input: RecsysExperimentOutcomeInput): Promise<void> {
    const event = createExperimentOutcomeEvent(input);
    await this.sink.trackEvent(event.eventName, event.properties, event.options);
  }
}

export function createAegisRecsys(sink: TelemetrySink): AegisRecsys {
  return new AegisRecsys(sink);
}

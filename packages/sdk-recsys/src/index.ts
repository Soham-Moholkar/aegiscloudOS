import { conversionEventSchema, recsysEventSchema } from "@aegiscloud/contracts";
import type {
  ConversionEventInput,
  JsonObject,
  RecsysEventInput,
  TelemetryEventOptions,
  TelemetrySink,
} from "@aegiscloud/shared-types";

export interface PreparedRecsysEvent {
  eventName: "recsys.impression" | "recsys.click" | "recsys.conversion";
  properties: JsonObject;
  options: TelemetryEventOptions;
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
  if (input.featureFreshnessSeconds !== undefined) {
    properties.featureFreshnessSeconds = input.featureFreshnessSeconds;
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
}

export function createAegisRecsys(sink: TelemetrySink): AegisRecsys {
  return new AegisRecsys(sink);
}

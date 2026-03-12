import { aiCoreEventSchema } from "@aegiscloud/contracts";
import type { AICoreEventInput, JsonObject, TelemetryEventOptions, TelemetrySink } from "@aegiscloud/shared-types";

export interface PreparedAICoreEvent {
  eventName: "ai.model.invocation";
  properties: JsonObject;
  options: TelemetryEventOptions;
}

export function createModelEvent(input: AICoreEventInput): PreparedAICoreEvent {
  const event = aiCoreEventSchema.parse(input);
  const properties: JsonObject = {
    modelProvider: event.modelProvider,
    modelName: event.modelName,
    latencyMs: event.latencyMs,
    ...event.metadata,
  };

  if (event.promptVersionTag) {
    properties.promptVersionTag = event.promptVersionTag;
  }
  if (event.costEstimateUsd !== undefined) {
    properties.costEstimateUsd = event.costEstimateUsd;
  }
  if (event.tokenUsage) {
    properties.tokenUsage = {
      inputTokens: event.tokenUsage.inputTokens,
      outputTokens: event.tokenUsage.outputTokens,
      ...(event.tokenUsage.totalTokens !== undefined
        ? { totalTokens: event.tokenUsage.totalTokens }
        : {}),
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
  constructor(private readonly sink: TelemetrySink) {}

  async trackModelEvent(input: AICoreEventInput): Promise<void> {
    const event = createModelEvent(input);
    await this.sink.trackEvent(event.eventName, event.properties, event.options);
  }
}

export function createAegisAICore(sink: TelemetrySink): AegisAICore {
  return new AegisAICore(sink);
}

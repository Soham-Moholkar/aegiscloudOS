# @aegiscloud/sdk-ai-core

Typed AI instrumentation helpers for AegisCloud OS.

## Included

- `createModelEvent`
- `createAegisAICore`
- model/provider metadata
- latency, token-usage, and cost fields
- prompt version and tool-call metadata
- quality score, fallback reason, cache metadata, and provider comparison tags

## Example

```ts
import { createAegisNodeClient } from "@aegiscloud/sdk-node";
import { createAegisAICore } from "@aegiscloud/sdk-ai-core";

const transport = createAegisNodeClient({
  secretKey: "sk_live_xxx",
  baseUrl: "http://127.0.0.1:8100",
  tenantId: "tenant_123",
  workspaceId: "workspace_ai",
  projectId: "project_agents",
});

const ai = createAegisAICore(transport);

await ai.trackModelEvent({
  modelProvider: "openai",
  modelName: "gpt-5",
  latencyMs: 412,
  promptVersionTag: "support-v4",
  qualityScore: 0.92,
  fallbackReason: "provider-latency-threshold",
  providerComparisonTag: "openai-vs-anthropic",
  cacheMetadata: {
    cacheHit: true,
    cacheLayer: "semantic",
  },
  tokenUsage: {
    inputTokens: 320,
    outputTokens: 120,
    totalTokens: 440,
  },
  toolCalls: [{ toolName: "search", status: "success", latencyMs: 41 }],
});
```

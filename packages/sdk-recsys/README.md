# @aegiscloud/sdk-recsys

Recommendation and experimentation event helpers for AegisCloud OS.

## Included

- `createAegisRecsys`
- `createImpressionEvent`
- `createClickEvent`
- `createConversionEvent`
- ranking-version, experiment, and feature-freshness fields

## Example

```ts
import { createAegisNodeClient } from "@aegiscloud/sdk-node";
import { createAegisRecsys } from "@aegiscloud/sdk-recsys";

const transport = createAegisNodeClient({
  secretKey: "sk_live_xxx",
  baseUrl: "http://127.0.0.1:8100",
  tenantId: "tenant_123",
  workspaceId: "workspace_growth",
  projectId: "project_recommendations",
});

const recsys = createAegisRecsys(transport);

await recsys.trackImpression({
  entityId: "item_42",
  rankingVersion: "ranker-v18",
  experimentTag: "home-feed-a",
  featureFreshnessSeconds: 12,
});
```

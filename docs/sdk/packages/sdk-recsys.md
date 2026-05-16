# @aegiscloud/sdk-recsys

Recommendation and experimentation event helpers for AegisCloud OS.

## Included

- `createAegisRecsys`
- `createImpressionEvent`
- `createClickEvent`
- `createConversionEvent`
- `trackFreshness` and `trackExperimentOutcome`
- ranking-version, cohort, segment, uplift, and freshness fields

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
  embeddingFreshnessSeconds: 180,
  cohortTag: "returning-users",
  segment: "luxury",
});
await recsys.trackExperimentOutcome({
  entityId: "item_42",
  rankingVersion: "ranker-v18",
  experimentTag: "home-feed-a",
  upliftPercent: 5.6,
});
```

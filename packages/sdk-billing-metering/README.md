# @aegiscloud/sdk-billing-metering

Usage and billing event helpers for AegisCloud OS.

## Included

- `createAegisBillingMetering`
- `createUsageEvent`
- `createMeterRecordEvent`
- `recordBudgetAlert`
- `recordForecastMarker`
- mode-aware billing metadata
- meter, budget, and forecast helpers for later billing APIs

## Example

```ts
import { createAegisBillingMetering } from "@aegiscloud/sdk-billing-metering";
import { createAegisNodeClient } from "@aegiscloud/sdk-node";

const transport = createAegisNodeClient({
  secretKey: "sk_live_xxx",
  baseUrl: "http://127.0.0.1:8100",
  tenantId: "tenant_123",
  workspaceId: "workspace_finops",
  projectId: "project_billing",
});

const billing = createAegisBillingMetering(transport);

await billing.recordUsage({
  meter: "gpu_minutes",
  quantity: 90,
  unit: "minute",
  modeAwareKind: "usage",
  category: "compute",
  budgetName: "monthly-gpu",
});
await billing.recordForecastMarker({
  forecastName: "month-end-spend",
  forecastWindow: "next-30d",
  estimatedAmount: 1842,
  currency: "USD",
});
```

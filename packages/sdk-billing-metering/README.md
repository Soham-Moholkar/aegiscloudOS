# @aegiscloud/sdk-billing-metering

Usage and billing event helpers for AegisCloud OS.

## Included

- `createAegisBillingMetering`
- `createUsageEvent`
- `createMeterRecordEvent`
- mode-aware billing metadata
- meter and quantity helpers for later billing APIs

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
});
```

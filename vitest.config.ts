import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@aegiscloud/contracts": path.resolve("packages/contracts/src/index.ts"),
      "@aegiscloud/shared-types": path.resolve("packages/shared-types/src/index.ts"),
      "@aegiscloud/shared-utils": path.resolve("packages/shared-utils/src/index.ts"),
      "@aegiscloud/sdk-web": path.resolve("packages/sdk-web/src/index.ts"),
      "@aegiscloud/sdk-node": path.resolve("packages/sdk-node/src/index.ts"),
      "@aegiscloud/sdk-ai-core": path.resolve("packages/sdk-ai-core/src/index.ts"),
      "@aegiscloud/sdk-recsys": path.resolve("packages/sdk-recsys/src/index.ts"),
      "@aegiscloud/sdk-billing-metering": path.resolve(
        "packages/sdk-billing-metering/src/index.ts",
      ),
    },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "packages/sdk-*/tests/**/*.test.ts"],
  },
});

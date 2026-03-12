export type SdkCatalogEntry = {
  slug:
    | "sdk-web"
    | "sdk-node"
    | "sdk-python"
    | "sdk-ai-core"
    | "sdk-recsys"
    | "sdk-billing-metering"
    | "shared-foundations";
  title: string;
  packageName: string;
  runtime: string;
  installCommand: string;
  detailHref: string;
  downloadHref: string;
  summary: string;
  capabilities: string[];
  docsNotes: string[];
  starterFiles: string[];
  keyType: "publishable" | "secret" | "mixed";
};

export const sdkCatalog: SdkCatalogEntry[] = [
  {
    slug: "sdk-web",
    title: "Web SDK",
    packageName: "@aegiscloud/sdk-web",
    runtime: "Browser",
    installCommand: "pnpm add @aegiscloud/sdk-web",
    detailHref: "/sdk/packages/sdk-web",
    downloadHref: "/api/sdk-bundles/sdk-web",
    summary:
      "Browser-safe client for page views, route instrumentation, performance markers, browser errors, and conversion funnel events.",
    capabilities: [
      "Publishable-key setup",
      "Page view and custom event tracking",
      "Route-performance helpers",
      "Browser error markers",
      "Session summary hooks",
      "Conversion funnel helpers",
    ],
    docsNotes: [
      "Use for browser telemetry and frontend signal capture.",
      "Pair with secret-key server SDKs for full request correlation.",
    ],
    starterFiles: ["README.md", "examples/basic.ts", ".env.example", "START_HERE.md"],
    keyType: "publishable",
  },
  {
    slug: "sdk-node",
    title: "Node SDK",
    packageName: "@aegiscloud/sdk-node",
    runtime: "Node services",
    installCommand: "pnpm add @aegiscloud/sdk-node",
    detailHref: "/sdk/packages/sdk-node",
    downloadHref: "/api/sdk-bundles/sdk-node",
    summary:
      "Server-side transport client for custom events, API latency, service health, deployment annotations, and usage metering.",
    capabilities: [
      "Secret-key setup",
      "API latency and metric helpers",
      "Deployment annotations",
      "Service-health signals",
      "Request-correlation helpers",
      "Usage metering helpers",
    ],
    docsNotes: [
      "Use for services, queues, and backend API surfaces.",
      "Provides the transport sink used by AI and billing helper packages.",
    ],
    starterFiles: ["README.md", "examples/basic.ts", ".env.example", "START_HERE.md"],
    keyType: "secret",
  },
  {
    slug: "sdk-python",
    title: "Python SDK",
    packageName: "aegiscloud-sdk",
    runtime: "Python services and jobs",
    installCommand: "pip install aegiscloud-sdk",
    detailHref: "/sdk/packages/sdk-python",
    downloadHref: "/api/sdk-bundles/sdk-python",
    summary:
      "Typed Python client for events and metrics in batch jobs, workers, model pipelines, and backend services.",
    capabilities: [
      "Secret-key setup",
      "Typed event submission",
      "Metric submission",
      "Minimal client surface",
      "Batch and job instrumentation",
    ],
    docsNotes: [
      "Use from jobs, workers, ML pipelines, and service-side Python apps.",
      "Matches the same core telemetry contract as the web and Node SDKs.",
    ],
    starterFiles: ["README.md", "examples/basic.py", ".env.example", "START_HERE.md"],
    keyType: "secret",
  },
  {
    slug: "sdk-ai-core",
    title: "AI Core SDK",
    packageName: "@aegiscloud/sdk-ai-core",
    runtime: "Model instrumentation",
    installCommand: "pnpm add @aegiscloud/sdk-ai-core",
    detailHref: "/sdk/packages/sdk-ai-core",
    downloadHref: "/api/sdk-bundles/sdk-ai-core",
    summary:
      "Typed helpers for provider and model names, latency, token usage, fallback reasons, quality feedback, cache metadata, and tool calls.",
    capabilities: [
      "Model/provider tagging",
      "Latency and token usage",
      "Cost estimate field",
      "Prompt version tags",
      "Cache and fallback metadata",
      "Quality score and tool-call metadata",
    ],
    docsNotes: [
      "Use together with the Node SDK sink for server-side model monitoring.",
      "Designed to feed model health and provider comparison views in the dashboard.",
    ],
    starterFiles: ["README.md", "examples/basic.ts", ".env.example", "START_HERE.md"],
    keyType: "secret",
  },
  {
    slug: "sdk-recsys",
    title: "Recommendation SDK",
    packageName: "@aegiscloud/sdk-recsys",
    runtime: "Ranking and personalization",
    installCommand: "pnpm add @aegiscloud/sdk-recsys",
    detailHref: "/sdk/packages/sdk-recsys",
    downloadHref: "/api/sdk-bundles/sdk-recsys",
    summary:
      "Typed helpers for impression, click, conversion, cohort and segment metadata, freshness fields, and experiment uplift tracking.",
    capabilities: [
      "Impression, click, conversion",
      "Ranking-version tags",
      "Cohort and segment helpers",
      "Experiment tags",
      "Feature and embedding freshness",
      "Uplift metadata",
    ],
    docsNotes: [
      "Use when recommendations and personalization need to stay tied to operational visibility.",
      "Designed to power the funnel, segment, and freshness views in the dashboard.",
    ],
    starterFiles: ["README.md", "examples/basic.ts", ".env.example", "START_HERE.md"],
    keyType: "secret",
  },
  {
    slug: "sdk-billing-metering",
    title: "Billing Metering SDK",
    packageName: "@aegiscloud/sdk-billing-metering",
    runtime: "Usage and finance signals",
    installCommand: "pnpm add @aegiscloud/sdk-billing-metering",
    detailHref: "/sdk/packages/sdk-billing-metering",
    downloadHref: "/api/sdk-bundles/sdk-billing-metering",
    summary:
      "Helpers for usage events, budget markers, category-aware metering, forecast markers, and common billing event shapes.",
    capabilities: [
      "Usage event helpers",
      "Meter recording helpers",
      "Budget event markers",
      "Forecast markers",
      "Category-aware usage metadata",
    ],
    docsNotes: [
      "Use when spend, savings, and billing signals need to land in the same control plane.",
      "Feeds finance dashboards, budget alerts, and invoice previews.",
    ],
    starterFiles: ["README.md", "examples/basic.ts", ".env.example", "START_HERE.md"],
    keyType: "secret",
  },
  {
    slug: "shared-foundations",
    title: "Shared Foundations",
    packageName: "@aegiscloud/contracts + shared foundations",
    runtime: "Contracts and utilities",
    installCommand: "pnpm add @aegiscloud/contracts @aegiscloud/shared-types @aegiscloud/shared-utils",
    detailHref: "/sdk/packages/shared-foundations",
    downloadHref: "/api/sdk-bundles/shared-foundations",
    summary:
      "Shared schema, type, and utility layer behind the SDK family, covering contracts, batching, retry, correlation, and transport helpers.",
    capabilities: [
      "Shared contracts",
      "Portable types",
      "Retry helpers",
      "Correlation helpers",
      "Batching and transport utilities",
    ],
    docsNotes: [
      "Use when building directly on top of the AegisCloud SDK ecosystem.",
      "These packages are the alignment layer behind the transport SDKs.",
    ],
    starterFiles: ["README.md", "bundle-map.txt", ".env.example", "START_HERE.md"],
    keyType: "mixed",
  },
];

export function getSdkCatalogEntry(slug: string) {
  return sdkCatalog.find((entry) => entry.slug === slug);
}

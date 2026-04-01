import type { LucideIcon } from "lucide-react";
import {
  Activity,
  AppWindow,
  Bot,
  Boxes,
  BriefcaseBusiness,
  Compass,
  CloudCog,
  DatabaseZap,
  DollarSign,
  Files,
  GitBranchPlus,
  Globe2,
  Home,
  Logs,
  MessageSquareText,
  Network,
  SearchCheck,
  Shield,
  Sparkles,
  TableProperties,
} from "lucide-react";

export interface AppNavItem {
  href: string;
  label: string;
  summary: string;
  icon: LucideIcon;
  group: "Observe" | "Tools" | "Govern";
  kind: "primary" | "tool";
}

export const appNavigation: AppNavItem[] = [
  {
    href: "/app",
    label: "Home",
    summary: "Problem posture, service health, hotspots, and saved dashboards.",
    icon: Home,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/problems",
    label: "Problems",
    summary: "Severity, impact, affected entities, and remediation guides.",
    icon: SearchCheck,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/services",
    label: "Services",
    summary: "Response time, throughput, dependencies, and deployments.",
    icon: AppWindow,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/traces",
    label: "Traces",
    summary: "Latency distribution, waterfall detail, and span metadata.",
    icon: Activity,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/topology",
    label: "Topology",
    summary: "Entity graph, service relationships, and health overlays.",
    icon: Network,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/processes",
    label: "Processes",
    summary: "Communication graph, retransmits, and process-flow inspection.",
    icon: Compass,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/infra",
    label: "Infra",
    summary: "Hosts, Kubernetes resources, and cloud health inventory.",
    icon: GitBranchPlus,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/infra/kubernetes",
    label: "Kubernetes",
    summary: "Cluster posture, pod phase mix, quotas, and workload usage.",
    icon: Boxes,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/infra/cloud",
    label: "Cloud",
    summary: "Region footprint, accounts, service categories, and hotspots.",
    icon: Globe2,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/logs",
    label: "Logs",
    summary: "Histogram, facets, query panel, and detail inspection.",
    icon: Logs,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/map",
    label: "Map",
    summary: "Global user experience and infrastructure geography.",
    icon: Globe2,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/dashboards",
    label: "Dashboards",
    summary: "Saved boards, widget builder, variables, and pin targets.",
    icon: TableProperties,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/notebooks",
    label: "Notebooks",
    summary: "Read-only investigation notes and saved analysis trails.",
    icon: Files,
    group: "Observe",
    kind: "primary",
  },
  {
    href: "/app/tools/automation",
    label: "Automation",
    summary: "Cloud autopilot, approvals, savings, and rollback state.",
    icon: CloudCog,
    group: "Tools",
    kind: "tool",
  },
  {
    href: "/app/tools/ai",
    label: "AI Intelligence",
    summary: "Model health, recommendation intelligence, and personalization monitoring.",
    icon: Sparkles,
    group: "Tools",
    kind: "tool",
  },
  {
    href: "/app/tools/finance",
    label: "Finance",
    summary: "Billing, usage, forecast, and savings history.",
    icon: DollarSign,
    group: "Tools",
    kind: "tool",
  },
  {
    href: "/app/tools/orchestration",
    label: "Orchestration",
    summary: "Runtime graph, action queue, MCP health, and explainability.",
    icon: Bot,
    group: "Tools",
    kind: "tool",
  },
  {
    href: "/app/tools/integrations",
    label: "Integrations",
    summary: "SDK downloads, install commands, API keys, and setup status.",
    icon: Boxes,
    group: "Tools",
    kind: "tool",
  },
  {
    href: "/app/tools/database",
    label: "Database",
    summary: "Read-only schema view, scoped rows, and project table health.",
    icon: DatabaseZap,
    group: "Tools",
    kind: "tool",
  },
  {
    href: "/app/tools/security",
    label: "Security",
    summary: "Keys, auth events, policy signals, and suspicious activity.",
    icon: Shield,
    group: "Govern",
    kind: "tool",
  },
  {
    href: "/app/tools/audit",
    label: "Audit",
    summary: "Searchable change history and export workflow.",
    icon: BriefcaseBusiness,
    group: "Govern",
    kind: "tool",
  },
  {
    href: "/app/tools/communication",
    label: "Communication",
    summary: "Shared client and operator threads, alerts, and activity.",
    icon: MessageSquareText,
    group: "Govern",
    kind: "tool",
  },
];

export const primaryAppNavigation = appNavigation.filter(
  (item) => item.kind === "primary",
);

export const toolAppNavigation = appNavigation.filter(
  (item) => item.kind === "tool",
);

export const legacyAppRedirects = {
  overview: "/app",
  operations: "/app/services",
  "cloud-autopilot": "/app/tools/automation",
  "ai-intelligence": "/app/tools/ai",
  finance: "/app/tools/finance",
  orchestration: "/app/tools/orchestration",
  security: "/app/tools/security",
  audit: "/app/tools/audit",
  integrations: "/app/tools/integrations",
  communication: "/app/tools/communication",
  database: "/app/tools/database",
} as const;

export const toolRouteToLegacySection = {
  automation: "cloud-autopilot",
  ai: "ai-intelligence",
  finance: "finance",
  orchestration: "orchestration",
  integrations: "integrations",
  security: "security",
  audit: "audit",
  communication: "communication",
  database: "database",
} as const;

export type ToolRouteKey = keyof typeof toolRouteToLegacySection;

export function isToolRoute(value: string): value is ToolRouteKey {
  return value in toolRouteToLegacySection;
}

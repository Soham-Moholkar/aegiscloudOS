import type { LucideIcon } from "lucide-react";
import {
  Bot,
  Boxes,
  BriefcaseBusiness,
  CloudCog,
  DatabaseZap,
  DollarSign,
  LayoutDashboard,
  MessageSquareText,
  RadioTower,
  Shield,
  Sparkles,
} from "lucide-react";

export interface AppNavItem {
  href: string;
  label: string;
  summary: string;
  icon: LucideIcon;
  group: "Observe" | "Operate" | "Access";
}

export const appNavigation: AppNavItem[] = [
  {
    href: "/app/overview",
    label: "Overview",
    summary: "Cross-domain summary cards and recent activity.",
    icon: LayoutDashboard,
    group: "Observe",
  },
  {
    href: "/app/operations",
    label: "Operations",
    summary: "Performance, traffic, deploy health, and incidents.",
    icon: RadioTower,
    group: "Observe",
  },
  {
    href: "/app/cloud-autopilot",
    label: "Cloud Autopilot",
    summary: "Optimization actions, approvals, savings, and rollback state.",
    icon: CloudCog,
    group: "Operate",
  },
  {
    href: "/app/ai-intelligence",
    label: "AI Intelligence",
    summary: "Model health, recommendation intelligence, and personalization monitoring.",
    icon: Sparkles,
    group: "Observe",
  },
  {
    href: "/app/finance",
    label: "Finance",
    summary: "Billing, usage, forecast, and savings history.",
    icon: DollarSign,
    group: "Operate",
  },
  {
    href: "/app/orchestration",
    label: "Orchestration",
    summary: "Runtime graph, action queue, MCP health, and explainability.",
    icon: Bot,
    group: "Operate",
  },
  {
    href: "/app/database",
    label: "Database",
    summary: "Read-only schema view, scoped rows, and project table health.",
    icon: DatabaseZap,
    group: "Operate",
  },
  {
    href: "/app/security",
    label: "Security",
    summary: "Keys, auth events, policy signals, and suspicious activity.",
    icon: Shield,
    group: "Access",
  },
  {
    href: "/app/audit",
    label: "Audit",
    summary: "Searchable change history and export workflow.",
    icon: BriefcaseBusiness,
    group: "Access",
  },
  {
    href: "/app/integrations",
    label: "Integrations",
    summary: "SDK downloads, install commands, API keys, and setup status.",
    icon: Boxes,
    group: "Operate",
  },
  {
    href: "/app/communication",
    label: "Communication",
    summary: "Shared client and operator threads, alerts, and activity.",
    icon: MessageSquareText,
    group: "Access",
  },
];

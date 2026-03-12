import type { LucideIcon } from "lucide-react";
import {
  Bot,
  Boxes,
  BriefcaseBusiness,
  CloudCog,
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
}

export const appNavigation: AppNavItem[] = [
  {
    href: "/app/overview",
    label: "Overview",
    summary: "Cross-domain summary cards and recent activity.",
    icon: LayoutDashboard,
  },
  {
    href: "/app/operations",
    label: "Operations",
    summary: "Performance, traffic, deploy health, and incidents.",
    icon: RadioTower,
  },
  {
    href: "/app/cloud-autopilot",
    label: "Cloud Autopilot",
    summary: "Optimization actions, approvals, savings, and rollback state.",
    icon: CloudCog,
  },
  {
    href: "/app/ai-intelligence",
    label: "AI Intelligence",
    summary: "Model health, recommendation intelligence, and personalization monitoring.",
    icon: Sparkles,
  },
  {
    href: "/app/finance",
    label: "Finance",
    summary: "Billing, usage, forecast, and savings history.",
    icon: DollarSign,
  },
  {
    href: "/app/orchestration",
    label: "Orchestration",
    summary: "Runtime graph, action queue, MCP health, and explainability.",
    icon: Bot,
  },
  {
    href: "/app/security",
    label: "Security",
    summary: "Keys, auth events, policy signals, and suspicious activity.",
    icon: Shield,
  },
  {
    href: "/app/audit",
    label: "Audit",
    summary: "Searchable change history and export workflow.",
    icon: BriefcaseBusiness,
  },
  {
    href: "/app/integrations",
    label: "Integrations",
    summary: "SDK downloads, install commands, API keys, and setup status.",
    icon: Boxes,
  },
  {
    href: "/app/communication",
    label: "Communication",
    summary: "Shared client and operator threads, alerts, and activity.",
    icon: MessageSquareText,
  },
];

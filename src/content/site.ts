import type { LucideIcon } from "lucide-react";
import {
  Blocks,
  BookText,
  BriefcaseBusiness,
  Building2,
  CircleDollarSign,
  CloudCog,
  Command,
  LayoutDashboard,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export type SitePageKey =
  | "home"
  | "product"
  | "solutions"
  | "platform"
  | "sdk"
  | "observability"
  | "pricing"
  | "security"
  | "about"
  | "contact";

export interface SitePageDefinition {
  key: SitePageKey;
  href: string;
  label: string;
  title: string;
  summary: string;
  phase: string;
  icon: LucideIcon;
  plannedSections: string[];
  proofPoints: string[];
}

export const sitePages: Record<SitePageKey, SitePageDefinition> = {
  home: {
    key: "home",
    href: "/",
    label: "Home",
    title: "AegisCloud OS",
    summary: "Clarify the product, trust posture, operating modes, and conversion path from the first screen.",
    phase: "Phase 1",
    icon: CloudCog,
    plannedSections: [],
    proofPoints: [],
  },
  product: {
    key: "product",
    href: "/product",
    label: "Product",
    title: "Product overview",
    summary: "Explain the control plane, runtime graph, automation loop, and approval model without vague abstraction.",
    phase: "Phase 2",
    icon: BookText,
    plannedSections: [
      "What AegisCloud OS is",
      "Control plane vs data plane",
      "Shared runtime graph",
      "Six-step automation loop",
    ],
    proofPoints: [
      "Guardrails differentiate autonomous actions from approval-gated actions.",
      "The product is framed as managed operations, not passive monitoring.",
      "Operating modes A and B remain explicit in the core narrative.",
    ],
  },
  solutions: {
    key: "solutions",
    href: "/solutions",
    label: "Solutions",
    title: "Solutions by operating reality",
    summary: "Segment the product story by workload, team maturity, and operational constraint instead of generic personas.",
    phase: "Phase 3",
    icon: BriefcaseBusiness,
    plannedSections: [
      "SaaS platforms",
      "AI applications",
      "Recommendation systems",
      "Teams without deep DevOps capacity",
    ],
    proofPoints: [
      "Every solution page slice ties outcomes to specific Aegis mechanisms.",
      "Savings, runtime visibility, and deployment help are tailored by workload type.",
      "The page supports qualified demo conversion, not broad traffic only.",
    ],
  },
  platform: {
    key: "platform",
    href: "/platform",
    label: "Platform",
    title: "Platform and architecture",
    summary: "Show the system boundaries, execution path, provider adapters, and rollback posture with credible structure.",
    phase: "Phase 2",
    icon: Blocks,
    plannedSections: [
      "Control plane",
      "Execution layer",
      "MCP orchestration",
      "Credential lifecycle and rollback",
    ],
    proofPoints: [
      "Delegated access and short-lived credentials are first-class design elements.",
      "Action verification and rollback must appear operator-safe rather than autonomy for autonomy's sake.",
      "Architecture diagrams should serve clarity before beauty.",
    ],
  },
  sdk: {
    key: "sdk",
    href: "/sdk",
    label: "SDK",
    title: "SDK family",
    summary: "Demonstrate breadth across frontend, backend, AI, recommendation, deployment, billing, and audit surfaces.",
    phase: "Phase 2",
    icon: Command,
    plannedSections: [
      "Frontend and backend SDKs",
      "AI and RAG observability SDKs",
      "Deployment and cloud-connect packages",
      "Security, audit, and billing packages",
    ],
    proofPoints: [
      "Breadth is communicated through package maps, snippets, and domain-specific examples.",
      "The SDK page should make the platform feel adoptable, not theoretical.",
      "Code presentation must remain crisp on mobile breakpoints.",
    ],
  },
  observability: {
    key: "observability",
    href: "/observability",
    label: "Observability",
    title: "Dashboard and observability",
    summary: "Present believable product surfaces for performance, savings, model health, and orchestration telemetry.",
    phase: "Phase 3",
    icon: LayoutDashboard,
    plannedSections: [
      "Performance and traffic",
      "Savings and billing",
      "Model and recommendation intelligence",
      "Incident and agent console",
    ],
    proofPoints: [
      "Charts must feel real, with believable scales and contextual labels.",
      "Dashboard composition should read as an operator console, not a random analytics collage.",
      "Audit history and action logs reinforce trust.",
    ],
  },
  pricing: {
    key: "pricing",
    href: "/pricing",
    label: "Pricing",
    title: "Pricing and business model",
    summary: "Explain Mode A and Mode B pricing with platform fee, managed ops fee, optimization commission, and value framing.",
    phase: "Phase 3",
    icon: CircleDollarSign,
    plannedSections: [
      "Mode A pricing",
      "Mode B pricing",
      "Savings attribution example",
      "FAQ and qualification guidance",
    ],
    proofPoints: [
      "The pricing page must make the business model feel operationally credible.",
      "Savings examples should be concrete enough to pass scrutiny.",
      "FAQ should handle cloud ownership and billing visibility concerns directly.",
    ],
  },
  security: {
    key: "security",
    href: "/security",
    label: "Security",
    title: "Security and trust",
    summary: "Make trust concrete through least privilege, tenant isolation, short-lived credentials, and auditable approvals.",
    phase: "Phase 3",
    icon: ShieldCheck,
    plannedSections: [
      "Tenant isolation",
      "Credential lifecycle",
      "Policy controls",
      "Auditability and accountability",
    ],
    proofPoints: [
      "Security language stays precise and compliance-minded without pretending formal certification claims.",
      "Approval thresholds and operator accountability are central proof points.",
      "The page must support enterprise diligence conversations.",
    ],
  },
  about: {
    key: "about",
    href: "/about",
    label: "About",
    title: "About and vision",
    summary: "Frame why AegisCloud exists, why now, and why fragmented cloud plus AI ops tooling leaves a gap.",
    phase: "Phase 4",
    icon: Sparkles,
    plannedSections: [
      "Mission",
      "Why now",
      "Problem with the current stack",
      "Why AegisCloud is different",
    ],
    proofPoints: [
      "The page should sound like a real company point of view, not manifesto filler.",
      "Vision stays connected to product mechanics and operator pain.",
      "Tone remains measured and credible.",
    ],
  },
  contact: {
    key: "contact",
    href: "/contact",
    label: "Contact",
    title: "Contact and book demo",
    summary: "Capture qualified interest with a serious intake flow tailored to workload and cloud ownership mode.",
    phase: "Phase 4",
    icon: Building2,
    plannedSections: [
      "Inquiry form",
      "Qualification prompts",
      "Mode interest",
      "Alternative contact routes",
    ],
    proofPoints: [
      "The page should reduce friction without feeling low-trust.",
      "Qualification fields must reinforce that AegisCloud operates on real infrastructure decisions.",
      "CTA variants should align to demo, migration, or evaluation intent.",
    ],
  },
};

export const pageList = [
  sitePages.home,
  sitePages.product,
  sitePages.solutions,
  sitePages.platform,
  sitePages.sdk,
  sitePages.observability,
  sitePages.pricing,
  sitePages.security,
  sitePages.about,
  sitePages.contact,
];

export const primaryNavigation = [
  sitePages.product,
  sitePages.platform,
  sitePages.sdk,
  sitePages.observability,
  sitePages.pricing,
  sitePages.security,
];

export const footerNavigationGroups = [
  {
    title: "Platform",
    items: [sitePages.product, sitePages.platform, sitePages.sdk, sitePages.observability],
  },
  {
    title: "Trust",
    items: [sitePages.pricing, sitePages.security, sitePages.solutions, sitePages.about],
  },
  {
    title: "Conversion",
    items: [sitePages.contact],
  },
];

export const userJourneys = [
  {
    title: "Cloud and platform leaders",
    detail:
      "Need to see credible control boundaries, deployment modes, rollback posture, and cost accountability before they will engage.",
  },
  {
    title: "AI and recommendation teams",
    detail:
      "Need unified visibility across model health, recommendation quality, infrastructure drift, and deployment safety.",
  },
  {
    title: "Growth-stage SaaS operators",
    detail:
      "Need managed help without losing strategic control of infrastructure or introducing opaque pricing behavior.",
  },
  {
    title: "Commercial decision-makers",
    detail:
      "Need a clear explanation of how AegisCloud earns revenue, how savings are attributed, and where the service reduces operational load.",
  },
];

export const designPillars = [
  {
    title: "Editorial clarity",
    detail:
      "Section layouts should read like a precise technical briefing, not a stack of interchangeable marketing tiles.",
  },
  {
    title: "Control-room surfaces",
    detail:
      "Panels, charts, and diagrams should feel like operating infrastructure, with disciplined borders, spacing, and labels.",
  },
  {
    title: "Signal-first accents",
    detail:
      "Accent colors are reserved for hierarchy, important metrics, or action states rather than ambient decoration.",
  },
  {
    title: "Calm futurism",
    detail:
      "Quietly advanced visual cues are acceptable when they strengthen trust and technical seriousness.",
  },
];

export const phaseRoadmap = [
  {
    title: "Discovery, IA, and design system",
    goal: "Lock page map, user journeys, design tokens, and starter route architecture.",
    exit: "No major structural ambiguity remains and the scaffold compiles with theme tokens and starter routes.",
  },
  {
    title: "App scaffold and marketing foundation",
    goal: "Ship the shell, homepage hero, trust framing, and the first polished conversion surface.",
    exit: "The homepage looks intentionally designed and the reusable building blocks are stable.",
  },
  {
    title: "Product, platform, and SDK depth",
    goal: "Explain the mechanics of the system through strong architecture and integration storytelling.",
    exit: "The product narrative is clear enough to support serious technical evaluation.",
  },
  {
    title: "Dashboard, pricing, security, and solutions",
    goal: "Build the credibility pages that make the model and operations posture believable.",
    exit: "The site can defend pricing, trust, and product breadth without hand-waving.",
  },
  {
    title: "About, contact, and asset pass",
    goal: "Complete brand point of view, contact conversion, and visual asset readiness.",
    exit: "All content is present and the site feels production complete rather than structurally complete only.",
  },
  {
    title: "QA, performance, and launch readiness",
    goal: "Remove rough edges, validate accessibility, and lock deployment-readiness.",
    exit: "The site is build-clean, test-clean, cohesive, and credible for launch.",
  },
];

export const testingChecklist = [
  "Lint, typecheck, and build after every phase before phase sign-off.",
  "Smoke-test route reachability and navigation behavior on desktop and mobile breakpoints.",
  "Check semantic landmarks, heading structure, and keyboard reachability whenever layout changes.",
  "Audit charts, tables, and forms for overflow, responsiveness, and accessible labeling before shipping.",
];

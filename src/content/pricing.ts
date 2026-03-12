export const pricingIntroStats = [
  {
    label: "Pricing components",
    value: "4",
    detail: "Platform fee, managed ops fee, optimization commission, and migration or deployment work where relevant.",
  },
  {
    label: "Operating modes",
    value: "2",
    detail: "The commercial model stays legible whether AegisCloud owns the cloud environment or operates inside the client account.",
  },
  {
    label: "Commercial principle",
    value: "Visible",
    detail: "Savings attribution and fee logic are part of the product story, not hidden behind generic service language.",
  },
];

export const pricingComponents = [
  {
    title: "Platform fee",
    detail: "Pays for the control plane, runtime graph, dashboarding, SDK surfaces, audit history, and policy-driven orchestration.",
  },
  {
    title: "Managed ops fee",
    detail: "Covers the human and system layer that operates deployments, incidents, remediation, and optimization execution.",
  },
  {
    title: "Optimization commission",
    detail: "Aligns captured savings with the optimization work that produced them, instead of leaving value ambiguous.",
  },
  {
    title: "Migration and deployment work",
    detail: "Applies when onboarding, migration, or substantial deployment shaping is part of the engagement.",
  },
];

export const modeCommercialNotes = [
  {
    title: "Mode A - Aegis-managed cloud",
    detail: "Cloud billing and operational responsibility live more directly inside the AegisCloud relationship, which simplifies execution and accountability.",
  },
  {
    title: "Mode B - Client-owned cloud",
    detail: "The client keeps cloud-account ownership while AegisCloud provides the control plane, managed operations, and optimization layer through delegated access.",
  },
];

export const savingsExampleRows = [
  {
    lineItem: "Baseline monthly spend",
    amount: "$148,000",
  },
  {
    lineItem: "Optimization captured",
    amount: "$18,600",
  },
  {
    lineItem: "Managed ops fee",
    amount: "$7,400",
  },
  {
    lineItem: "Optimization commission",
    amount: "$3,700",
  },
  {
    lineItem: "Net retained savings",
    amount: "$7,500",
  },
];

export const pricingFaq = [
  {
    question: "Is this just cloud brokerage with better dashboards?",
    answer:
      "No. The pricing model assumes AegisCloud is operating deployments, runtime changes, AI and recommendation observability, and optimization actions through a managed control plane.",
  },
  {
    question: "Do both operating modes use the same product?",
    answer:
      "Yes. The same control plane and dashboard model apply in both modes. The difference is who owns the cloud account and where billing responsibility begins.",
  },
  {
    question: "How do you prove savings attribution?",
    answer:
      "Savings are tied to actions and measured against baseline periods, service state, and change history so commercial outcomes remain reviewable.",
  },
  {
    question: "What if we only want visibility first and deeper managed operations later?",
    answer:
      "That is a valid path. The SDK and dashboard surfaces can establish context first, with deeper execution and managed-ops scope introduced after fit is proven.",
  },
];

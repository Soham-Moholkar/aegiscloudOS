export const portalSections = [
  "overview",
  "operations",
  "cloud-autopilot",
  "ai-intelligence",
  "finance",
  "orchestration",
  "database",
  "security",
  "audit",
  "integrations",
  "communication",
] as const;

export type PortalSectionKey = (typeof portalSections)[number];

export function isPortalSection(value: string): value is PortalSectionKey {
  return portalSections.includes(value as PortalSectionKey);
}

export function buildPortalQueryString(
  searchParams: Record<string, string | string[] | undefined>,
) {
  const query = new URLSearchParams();
  for (const [key, rawValue] of Object.entries(searchParams)) {
    if (!rawValue) {
      continue;
    }
    if (Array.isArray(rawValue)) {
      for (const entry of rawValue) {
        query.append(key, entry);
      }
      continue;
    }
    query.set(key, rawValue);
  }
  const serialized = query.toString();
  return serialized ? `?${serialized}` : "";
}

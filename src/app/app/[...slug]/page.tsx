import { ObservabilityRouteContent } from "@/components/app/observe-route-content";

export default async function ObservabilityCatchAllPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const resolvedParams = await params;
  const resolvedSearchParams = await searchParams;

  return (
    <ObservabilityRouteContent
      slug={resolvedParams.slug}
      searchParams={resolvedSearchParams}
    />
  );
}

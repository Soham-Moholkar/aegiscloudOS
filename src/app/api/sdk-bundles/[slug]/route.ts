import { NextResponse } from "next/server";

import { buildSdkStarterBundle, isSdkBundleSlug } from "@/lib/sdk-bundles";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  if (!isSdkBundleSlug(slug)) {
    return NextResponse.json({ detail: "Unknown SDK bundle." }, { status: 404 });
  }

  try {
    const archive = await buildSdkStarterBundle(slug);
    return new NextResponse(new Uint8Array(archive), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${slug}-starter.zip"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        detail:
          error instanceof Error ? error.message : "Failed to build the SDK bundle.",
      },
      { status: 500 },
    );
  }
}

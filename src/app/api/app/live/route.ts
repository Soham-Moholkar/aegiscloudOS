import { NextResponse } from "next/server";

import { getAppSessionToken } from "@/lib/app-session";

const BACKEND_BASE_URL = process.env.AEGISCLOUD_BACKEND_URL ?? "http://127.0.0.1:8100";

export async function GET(request: Request) {
  const sessionToken = await getAppSessionToken();
  if (!sessionToken) {
    return NextResponse.json({ detail: "Missing portal session." }, { status: 401 });
  }

  const url = new URL(request.url);
  const upstream = await fetch(
    `${BACKEND_BASE_URL}/api/v1/portal-data/stream${url.search}`,
    {
      headers: {
        "X-Session-Token": sessionToken,
      },
      cache: "no-store",
    },
  );

  if (!upstream.ok || !upstream.body) {
    return NextResponse.json({ detail: "Live stream is unavailable." }, { status: 502 });
  }

  return new Response(upstream.body, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}

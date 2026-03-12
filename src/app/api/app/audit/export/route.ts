import { NextResponse } from "next/server";

import { getAppSessionToken } from "@/lib/app-session";

const BACKEND_BASE_URL = process.env.AEGISCLOUD_BACKEND_URL ?? "http://127.0.0.1:8100";

export async function GET(request: Request) {
  const sessionToken = await getAppSessionToken();
  if (!sessionToken) {
    return NextResponse.json({ detail: "Missing portal session." }, { status: 401 });
  }

  const url = new URL(request.url);
  const response = await fetch(
    `${BACKEND_BASE_URL}/api/v1/portal/audit/export${url.search}`,
    {
      headers: {
        "X-Session-Token": sessionToken,
      },
      cache: "no-store",
    },
  );

  const text = await response.text();
  return new NextResponse(text, {
    status: response.status,
    headers: {
      "Content-Type": "text/csv",
      "Content-Disposition": 'attachment; filename="aegiscloud-audit-export.csv"',
    },
  });
}

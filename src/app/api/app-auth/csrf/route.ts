import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { issueCsrfCookie } from "@/lib/route-security";

export async function GET() {
  const token = randomUUID();
  const response = NextResponse.json(
    { csrf_token: token },
    {
      headers: {
        "Cache-Control": "no-store",
        "X-Aegis-CSRF-Initialized": "1",
        "X-Robots-Tag": "noindex",
        Vary: "Cookie",
      },
    },
  );
  issueCsrfCookie(response, token);
  return response;
}

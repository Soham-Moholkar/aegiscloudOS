import { NextResponse } from "next/server";

import { getAppSessionToken } from "@/lib/app-session";
import { logoutFromPortal } from "@/lib/backend-api";
import { clearSessionCookie, issueCsrfCookie, verifyCsrfRequest } from "@/lib/route-security";

export async function POST(request: Request) {
  const csrfFailure = verifyCsrfRequest(request);
  if (csrfFailure) {
    return csrfFailure;
  }

  const sessionToken = await getAppSessionToken();
  if (sessionToken) {
    try {
      await logoutFromPortal(sessionToken);
    } catch {
      // Clear the local cookie even if the backend session already expired.
    }
  }

  const response = NextResponse.json({ success: true }, { headers: { "Cache-Control": "no-store" } });
  clearSessionCookie(response);
  issueCsrfCookie(response);
  return response;
}

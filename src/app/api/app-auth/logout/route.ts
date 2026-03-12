import { NextResponse } from "next/server";

import { APP_SESSION_COOKIE, getAppSessionToken } from "@/lib/app-session";
import { logoutFromPortal } from "@/lib/backend-api";

export async function POST() {
  const sessionToken = await getAppSessionToken();
  if (sessionToken) {
    try {
      await logoutFromPortal(sessionToken);
    } catch {
      // Clear the local cookie even if the backend session already expired.
    }
  }

  const response = NextResponse.json({ success: true });
  response.cookies.delete(APP_SESSION_COOKIE);
  return response;
}

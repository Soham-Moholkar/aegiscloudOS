import { NextResponse } from "next/server";

import { APP_SESSION_COOKIE } from "@/lib/app-session";
import { loginToPortal } from "@/lib/backend-api";
import { issueCsrfCookie, verifyCsrfRequest } from "@/lib/route-security";

export async function POST(request: Request) {
  const csrfFailure = verifyCsrfRequest(request);
  if (csrfFailure) {
    return csrfFailure;
  }

  try {
    const payload = (await request.json()) as {
      email?: string;
      password?: string;
      project_slug?: string;
    };
    const session = await loginToPortal(
      payload.email ?? "",
      payload.password ?? "",
      payload.project_slug,
    );
    const response = NextResponse.json({
      success: true,
      user: session.user,
      current_context: session.current_context,
    });

    response.cookies.set(APP_SESSION_COOKIE, session.session_token, {
      httpOnly: true,
      sameSite: "strict",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 8,
    });
    issueCsrfCookie(response);
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    return NextResponse.json(
      { detail: error instanceof Error ? error.message : "Portal login failed." },
      { status: 401 },
    );
  }
}

import { NextResponse } from "next/server";

import { createObserveDashboard } from "@/lib/backend-api";
import { getAppSessionToken } from "@/lib/app-session";
import { verifyCsrfRequest } from "@/lib/route-security";

export async function POST(request: Request) {
  const csrfFailure = verifyCsrfRequest(request);
  if (csrfFailure) {
    return csrfFailure;
  }

  const sessionToken = await getAppSessionToken();
  if (!sessionToken) {
    return NextResponse.json({ detail: "Missing portal session." }, { status: 401 });
  }

  try {
    const payload = await request.json();
    const dashboard = await createObserveDashboard(sessionToken, payload);
    return NextResponse.json(dashboard, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { detail: error instanceof Error ? error.message : "Dashboard creation failed." },
      { status: 422 },
    );
  }
}

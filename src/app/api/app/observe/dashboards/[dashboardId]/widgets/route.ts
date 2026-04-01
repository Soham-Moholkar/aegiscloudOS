import { NextResponse } from "next/server";

import { createObserveDashboardWidget } from "@/lib/backend-api";
import { getAppSessionToken } from "@/lib/app-session";
import { verifyCsrfRequest } from "@/lib/route-security";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ dashboardId: string }> },
) {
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
    const { dashboardId } = await params;
    const dashboard = await createObserveDashboardWidget(sessionToken, dashboardId, payload);
    return NextResponse.json(dashboard, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { detail: error instanceof Error ? error.message : "Widget creation failed." },
      { status: 422 },
    );
  }
}

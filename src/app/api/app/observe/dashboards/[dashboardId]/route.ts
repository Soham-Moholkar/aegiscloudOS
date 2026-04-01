import { NextResponse } from "next/server";

import { getAppSessionToken } from "@/lib/app-session";
import { updateObserveDashboard } from "@/lib/backend-api";
import { verifyCsrfRequest } from "@/lib/route-security";

export async function PATCH(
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
    const dashboard = await updateObserveDashboard(sessionToken, dashboardId, payload);
    return NextResponse.json(dashboard);
  } catch (error) {
    return NextResponse.json(
      { detail: error instanceof Error ? error.message : "Dashboard update failed." },
      { status: 422 },
    );
  }
}

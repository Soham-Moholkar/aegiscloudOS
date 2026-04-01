import { NextResponse } from "next/server";

import { deleteObserveDashboardWidget, updateObserveDashboardWidget } from "@/lib/backend-api";
import { getAppSessionToken } from "@/lib/app-session";
import { verifyCsrfRequest } from "@/lib/route-security";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ dashboardId: string; widgetId: string }> },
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
    const { dashboardId, widgetId } = await params;
    const dashboard = await updateObserveDashboardWidget(
      sessionToken,
      dashboardId,
      widgetId,
      payload,
    );
    return NextResponse.json(dashboard);
  } catch (error) {
    return NextResponse.json(
      { detail: error instanceof Error ? error.message : "Widget update failed." },
      { status: 422 },
    );
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ dashboardId: string; widgetId: string }> },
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
    const { dashboardId, widgetId } = await params;
    const dashboard = await deleteObserveDashboardWidget(sessionToken, dashboardId, widgetId);
    return NextResponse.json(dashboard);
  } catch (error) {
    return NextResponse.json(
      { detail: error instanceof Error ? error.message : "Widget deletion failed." },
      { status: 422 },
    );
  }
}

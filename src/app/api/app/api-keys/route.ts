import { NextResponse } from "next/server";

import { createPortalApiKey } from "@/lib/backend-api";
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
    const key = await createPortalApiKey(sessionToken, payload);
    return NextResponse.json(key, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { detail: error instanceof Error ? error.message : "API key creation failed." },
      { status: 422 },
    );
  }
}

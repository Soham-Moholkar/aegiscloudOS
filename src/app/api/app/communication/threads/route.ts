import { NextResponse } from "next/server";

import { getAppSessionToken } from "@/lib/app-session";
import { createPortalThread } from "@/lib/backend-api";

export async function POST(request: Request) {
  const sessionToken = await getAppSessionToken();
  if (!sessionToken) {
    return NextResponse.json({ detail: "Missing portal session." }, { status: 401 });
  }

  try {
    const payload = await request.json();
    const item = await createPortalThread(sessionToken, payload);
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { detail: error instanceof Error ? error.message : "Thread creation failed." },
      { status: 422 },
    );
  }
}

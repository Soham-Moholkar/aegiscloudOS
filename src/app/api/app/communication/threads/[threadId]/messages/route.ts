import { NextResponse } from "next/server";

import { getAppSessionToken } from "@/lib/app-session";
import { createPortalMessage } from "@/lib/backend-api";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ threadId: string }> },
) {
  const sessionToken = await getAppSessionToken();
  if (!sessionToken) {
    return NextResponse.json({ detail: "Missing portal session." }, { status: 401 });
  }

  try {
    const { threadId } = await params;
    const payload = await request.json();
    const item = await createPortalMessage(sessionToken, threadId, payload);
    return NextResponse.json(item, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { detail: error instanceof Error ? error.message : "Message posting failed." },
      { status: 422 },
    );
  }
}

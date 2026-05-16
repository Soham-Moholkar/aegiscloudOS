import { NextResponse } from "next/server";

import { getAppSessionToken } from "@/lib/app-session";
import { verifyCsrfRequest } from "@/lib/route-security";

export async function proxyAppMutation<TPayload, TResult>(
  request: Request,
  mutate: (sessionToken: string, payload: TPayload) => Promise<TResult>,
  failureMessage: string,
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
    const payload = (await request.json()) as TPayload;
    const result = await mutate(sessionToken, payload);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { detail: error instanceof Error ? error.message : failureMessage },
      { status: 422 },
    );
  }
}

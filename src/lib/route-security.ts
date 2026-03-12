import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";

import { APP_SESSION_COOKIE } from "@/lib/app-session";
import { APP_CSRF_COOKIE, APP_CSRF_HEADER } from "@/lib/security-constants";

function parseCookieValue(cookieHeader: string | null, key: string) {
  if (!cookieHeader) {
    return null;
  }

  const cookieEntry = cookieHeader
    .split(";")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${key}=`));

  if (!cookieEntry) {
    return null;
  }

  return decodeURIComponent(cookieEntry.slice(key.length + 1));
}

function resolveExpectedOrigin(request: Request) {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost ?? request.headers.get("host");
  if (!host) {
    return null;
  }

  const protocol =
    request.headers.get("x-forwarded-proto") ??
    (process.env.NODE_ENV === "production" ? "https" : "http");
  return `${protocol}://${host}`;
}

export function validateRequestOrigin(request: Request) {
  const expectedOrigin = resolveExpectedOrigin(request);
  const requestOrigin = request.headers.get("origin");
  const referer = request.headers.get("referer");

  if (!expectedOrigin) {
    return process.env.NODE_ENV === "production"
      ? "Unable to validate request origin."
      : null;
  }

  const candidate = requestOrigin ?? referer;
  if (!candidate) {
    return process.env.NODE_ENV === "production"
      ? "Missing request origin."
      : null;
  }

  try {
    const normalizedOrigin = new URL(candidate).origin;
    if (normalizedOrigin !== expectedOrigin) {
      return "Cross-site request origin rejected.";
    }
  } catch {
    return "Invalid request origin.";
  }

  return null;
}

export function verifyCsrfRequest(request: Request) {
  const originError = validateRequestOrigin(request);
  if (originError) {
    return NextResponse.json({ detail: originError }, { status: 403 });
  }

  const cookieToken = parseCookieValue(request.headers.get("cookie"), APP_CSRF_COOKIE);
  const headerToken = request.headers.get(APP_CSRF_HEADER);
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return NextResponse.json({ detail: "Missing or invalid CSRF token." }, { status: 403 });
  }

  return null;
}

export function issueCsrfCookie(response: NextResponse, token = randomUUID()) {
  response.cookies.set(APP_CSRF_COOKIE, token, {
    httpOnly: false,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 8,
  });
  return token;
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.delete(APP_SESSION_COOKIE);
}

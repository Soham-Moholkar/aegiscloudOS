"use client";

import { APP_CSRF_COOKIE, APP_CSRF_HEADER } from "@/lib/security-constants";

let pendingToken: Promise<string> | null = null;

function readCookie(name: string) {
  if (typeof document === "undefined") {
    return null;
  }

  const cookieEntry = document.cookie
    .split(";")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${name}=`));

  if (!cookieEntry) {
    return null;
  }

  return decodeURIComponent(cookieEntry.slice(name.length + 1));
}

export async function ensureCsrfToken() {
  const existingToken = readCookie(APP_CSRF_COOKIE);
  if (existingToken) {
    return existingToken;
  }

  if (!pendingToken) {
    pendingToken = fetch("/api/app-auth/csrf", {
      cache: "no-store",
      credentials: "same-origin",
    })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Unable to initialize CSRF protection.");
        }
        const payload = (await response.json()) as { csrf_token: string };
        return payload.csrf_token;
      })
      .finally(() => {
        pendingToken = null;
      });
  }

  return pendingToken;
}

export async function csrfFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const token = await ensureCsrfToken();
  return fetch(input, {
    ...init,
    headers: {
      ...(init.headers ?? {}),
      [APP_CSRF_HEADER]: token,
    },
  });
}

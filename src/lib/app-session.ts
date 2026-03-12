import { cookies } from "next/headers";

export const APP_SESSION_COOKIE = "aegis_portal_session";

export async function getAppSessionToken() {
  const cookieStore = await cookies();
  return cookieStore.get(APP_SESSION_COOKIE)?.value ?? null;
}

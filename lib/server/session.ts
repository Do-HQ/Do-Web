import "server-only";

import { cookies } from "next/headers";

/**
 * The session lives in one cookie that page JavaScript can't read (httpOnly),
 * that only travels over HTTPS in production (Secure), and that isn't sent on
 * cross-site requests (SameSite=Lax). In production the __Host- prefix also
 * locks it to this exact host and path. The API stores only a hash of it.
 */
const prod = process.env.NODE_ENV === "production";
export const SESSION_COOKIE = prod ? "__Host-sq_session" : "sq_session";

export function sessionCookieOptions(expires: Date) {
  return { httpOnly: true, secure: prod, sameSite: "lax" as const, path: "/", expires };
}

/**
 * Which of the user's workspaces is open. Not a secret: the API checks
 * membership on every request and falls back to the first workspace.
 */
export const WORKSPACE_COOKIE = prod ? "__Host-sq_ws" : "sq_ws";
export const workspaceCookieOptions = { httpOnly: true, secure: prod, sameSite: "lax" as const, path: "/", maxAge: 60 * 60 * 24 * 365 };

export async function activeWorkspace(): Promise<string | null> {
  const v = (await cookies()).get(WORKSPACE_COOKIE)?.value ?? null;
  return v && /^[0-9a-fA-F-]{36}$/.test(v) ? v : null;
}

/** The signed-in user's session token, or null when signed out. Never send this to the browser. */
export async function sessionToken(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(SESSION_COOKIE)?.value ?? null;
}

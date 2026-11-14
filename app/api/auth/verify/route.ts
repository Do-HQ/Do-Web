import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/server/session";
import { clientInfo, jsonError, noStore, readJSON, sameOrigin } from "@/lib/server/auth-route";

type Verified = {
  token: string;
  expiresAt: string;
  user: { id: string; email: string; name: string };
  isNew: boolean;
  hasWorkspace: boolean;
};

/**
 * Check the code. On success the session token goes into an httpOnly cookie;
 * the response body never contains it, so page scripts can't read or leak it.
 */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return jsonError(403, "cross_site", "Requests must come from Squircle itself.");
  const body = await readJSON<{ email?: unknown; code?: unknown }>(req);
  if (!body || typeof body.email !== "string" || typeof body.code !== "string") {
    return jsonError(400, "invalid", "Enter the 6-digit code from the email.");
  }
  let res: Response;
  try {
    res = await backendFetch("/v1/auth/verify", { method: "POST", body: { email: body.email, code: body.code }, client: clientInfo(req) });
  } catch {
    return jsonError(502, "api_unreachable", "Squircle can't reach its server right now. Try again in a moment.");
  }
  const data = await res.json();
  if (!res.ok) return NextResponse.json(data, { status: res.status, headers: noStore });

  const v = data as Verified;
  const out = NextResponse.json(
    { user: { name: v.user.name, email: v.user.email }, isNew: v.isNew, hasWorkspace: v.hasWorkspace },
    { headers: noStore },
  );
  out.cookies.set(SESSION_COOKIE, v.token, sessionCookieOptions(new Date(v.expiresAt)));
  return out;
}

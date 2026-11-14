import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { SESSION_COOKIE, sessionToken, WORKSPACE_COOKIE } from "@/lib/server/session";
import { jsonError, noStore, sameOrigin } from "@/lib/server/auth-route";

/** End the session on the server, then drop the cookie. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return jsonError(403, "cross_site", "Requests must come from Squircle itself.");
  const session = await sessionToken();
  if (session) {
    // Even if the API can't be reached, the cookie is still removed below.
    await backendFetch("/v1/auth/sign-out", { method: "POST", body: {}, session }).catch(() => null);
  }
  const out = new NextResponse(null, { status: 204, headers: noStore });
  out.cookies.delete(SESSION_COOKIE);
  out.cookies.delete(WORKSPACE_COOKIE);
  return out;
}

import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { SESSION_COOKIE, sessionToken, WORKSPACE_COOKIE } from "@/lib/server/session";
import { jsonError, noStore, sameOrigin } from "@/lib/server/auth-route";

/** End every session this person has (all devices), then drop this browser's cookies. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return jsonError(403, "cross_site", "Requests must come from Squircle itself.");
  const session = await sessionToken();
  if (!session) return jsonError(401, "signed_out", "Sign in to continue.");
  const res = await backendFetch("/v1/auth/sign-out-everywhere", { method: "POST", body: {}, session }).catch(() => null);
  if (!res) return jsonError(502, "api_unreachable", "Squircle can't reach its server right now. Try again in a moment.");
  if (!res.ok) return NextResponse.json(await res.json().catch(() => null), { status: res.status, headers: noStore });
  const out = new NextResponse(null, { status: 204, headers: noStore });
  out.cookies.delete(SESSION_COOKIE);
  out.cookies.delete(WORKSPACE_COOKIE);
  return out;
}

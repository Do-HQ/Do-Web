import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { clientInfo, jsonError, noStore, readJSON, sameOrigin } from "@/lib/server/auth-route";
import { sessionToken, WORKSPACE_COOKIE, workspaceCookieOptions } from "@/lib/server/session";

/** Accept an invite as the signed-in person, and open that workspace. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return jsonError(403, "cross_site", "Requests must come from Squircle itself.");
  const session = await sessionToken();
  if (!session) return jsonError(401, "signed_out", "Sign in to accept this invite.");
  const body = await readJSON<{ token?: unknown }>(req);
  if (!body || typeof body.token !== "string") return jsonError(400, "invalid", "This invite link isn't valid.");
  let res: Response;
  try {
    res = await backendFetch("/v1/invites/accept", { method: "POST", body: { token: body.token }, session, client: clientInfo(req) });
  } catch {
    return jsonError(502, "api_unreachable", "Squircle can't reach its server right now. Try again in a moment.");
  }
  const data = await res.json().catch(() => null);
  const out = NextResponse.json(data, { status: res.status, headers: noStore });
  if (res.ok) out.cookies.set(WORKSPACE_COOKIE, (data as { id: string }).id, workspaceCookieOptions);
  return out;
}

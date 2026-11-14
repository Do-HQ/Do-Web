import { NextResponse, type NextRequest } from "next/server";
import { backend } from "@/lib/server/backend";
import { jsonError, noStore, readJSON, sameOrigin } from "@/lib/server/auth-route";
import { sessionToken, WORKSPACE_COOKIE, workspaceCookieOptions } from "@/lib/server/session";

/** Switch to another of your workspaces. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return jsonError(403, "cross_site", "Requests must come from Squircle itself.");
  const session = await sessionToken();
  if (!session) return jsonError(401, "signed_out", "Sign in to continue.");
  const body = await readJSON<{ id?: unknown }>(req);
  if (!body || typeof body.id !== "string") return jsonError(400, "invalid", "Pick a workspace.");
  try {
    const me = await backend<{ workspaces: { id: string }[] }>("/v1/auth/me", { session });
    if (!me.workspaces.some((w) => w.id === body.id)) return jsonError(404, "not_found", "You're not in that workspace.");
  } catch {
    return jsonError(502, "api_unreachable", "Squircle can't reach its server right now. Try again in a moment.");
  }
  const out = new NextResponse(null, { status: 204, headers: noStore });
  out.cookies.set(WORKSPACE_COOKIE, body.id, workspaceCookieOptions);
  return out;
}

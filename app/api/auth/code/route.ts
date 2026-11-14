import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { clientInfo, jsonError, noStore, readJSON, sameOrigin } from "@/lib/server/auth-route";

/** Ask for a sign-in code by email. */
export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return jsonError(403, "cross_site", "Requests must come from Squircle itself.");
  const body = await readJSON<{ email?: unknown }>(req);
  if (!body || typeof body.email !== "string") return jsonError(400, "invalid", "Enter a valid email address.");
  try {
    const res = await backendFetch("/v1/auth/code", { method: "POST", body: { email: body.email }, client: clientInfo(req) });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status, headers: noStore });
  } catch {
    return jsonError(502, "api_unreachable", "Squircle can't reach its server right now. Try again in a moment.");
  }
}

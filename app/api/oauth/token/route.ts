import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { clientInfo } from "@/lib/server/auth-route";
import { openCors } from "@/lib/server/origin";

const FIELDS = ["grant_type", "code", "redirect_uri", "client_id", "code_verifier", "refresh_token"] as const;

/** The token endpoint: a code (with its PKCE verifier) or a refresh token for tokens. */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (raw.length > 16_384) return NextResponse.json({ error: "invalid_request" }, { status: 400, headers: openCors });
  // OAuth clients send a form; some send JSON.
  let input: Record<string, unknown> = {};
  if (req.headers.get("content-type")?.includes("application/json")) {
    try {
      input = JSON.parse(raw);
    } catch {
      return NextResponse.json({ error: "invalid_request" }, { status: 400, headers: openCors });
    }
  } else {
    input = Object.fromEntries(new URLSearchParams(raw));
  }
  const body = Object.fromEntries(FIELDS.map((f) => [f, typeof input[f] === "string" ? input[f] : ""]));
  try {
    const res = await backendFetch("/v1/oauth/token", { method: "POST", body: JSON.stringify(body), client: clientInfo(req) });
    return new NextResponse(res.body, {
      status: res.status === 500 ? 500 : res.status,
      headers: { ...openCors, "Content-Type": "application/json", "Cache-Control": "no-store", Pragma: "no-cache" },
    });
  } catch {
    return NextResponse.json({ error: "temporarily_unavailable" }, { status: 503, headers: openCors });
  }
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: openCors });
}

export const dynamic = "force-dynamic";

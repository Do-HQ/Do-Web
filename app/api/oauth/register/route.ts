import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { clientInfo } from "@/lib/server/auth-route";
import { openCors } from "@/lib/server/origin";

/** Dynamic client registration (RFC 7591): an MCP app introduces itself. */
export async function POST(req: NextRequest) {
  const body = await req.text();
  if (body.length > 16_384) return NextResponse.json({ error: "invalid_client_metadata" }, { status: 400, headers: openCors });
  try {
    const res = await backendFetch("/v1/oauth/register", { method: "POST", body, client: clientInfo(req) });
    return new NextResponse(res.body, { status: res.status, headers: { ...openCors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "temporarily_unavailable" }, { status: 503, headers: openCors });
  }
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: openCors });
}

export const dynamic = "force-dynamic";

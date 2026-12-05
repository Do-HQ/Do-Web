import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { clientInfo } from "@/lib/server/auth-route";
import { openCors } from "@/lib/server/origin";

/**
 * Squircle's A2A endpoint (JSON-RPC): message/send, tasks/get, tasks/cancel.
 * Outside agents send their key as `Authorization: Bearer sqa_…`; the private
 * API checks it on every request.
 */
const headers = { ...openCors, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

function rpcError(status: number, code: number, message: string) {
  return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code, message } }, { status, headers });
}

export async function POST(req: NextRequest) {
  const key = /^Bearer\s+(sqa_[A-Za-z0-9_-]{20,80})$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!key) return rpcError(401, -32001, "Send your agent key as: Authorization: Bearer sqa_… (connect your agent in Squircle first).");
  const body = await req.text();
  if (body.length > 1 << 20) return rpcError(413, -32600, "That's more than 1 MB. Send less at once.");
  try {
    const res = await backendFetch("/v1/agent-api/a2a", { method: "POST", body, agentKey: key, client: clientInfo(req), signal: req.signal });
    if (res.status === 401) return rpcError(401, -32001, "That agent key isn't valid. Copy a new one from the agent's page in Squircle.");
    if (res.status === 429) return rpcError(429, -32000, "Too many requests. Wait a moment and try again.");
    return new NextResponse(res.body, { status: res.status, headers: { ...headers, "Content-Type": "application/json" } });
  } catch {
    return rpcError(502, -32603, "Squircle is unavailable right now. Try again in a minute.");
  }
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: openCors });
}

export const dynamic = "force-dynamic";

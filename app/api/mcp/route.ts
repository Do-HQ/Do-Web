import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { clientInfo } from "@/lib/server/auth-route";
import { openCors, publicOrigin } from "@/lib/server/origin";

/**
 * Squircle's MCP server, for agents like Claude Code, Codex and Cursor. They
 * add this address with their agent key (`Authorization: Bearer sqa_…`), or
 * sign in with OAuth (apps that only take an address, like Claude.ai
 * connectors and ChatGPT, get `sqo_…` tokens), and work through its tools. It forwards each JSON-RPC message to the private
 * API, which checks the key every time. Stateless: no sessions and no event
 * stream, so GET and DELETE are refused as the MCP spec allows.
 */

const MAX_BODY = 1 << 20;
const headers = { ...openCors, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Access-Control-Expose-Headers": "WWW-Authenticate" };

function rpcError(status: number, code: number, message: string) {
  return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code, message } }, { status, headers });
}

export async function POST(req: NextRequest) {
  // Where to sign in, for apps that start with no key (RFC 9728).
  const challenge = `Bearer realm="squircle", resource_metadata="${publicOrigin(req)}/.well-known/oauth-protected-resource"`;
  const key = /^Bearer\s+((?:sqa|sqo)_[A-Za-z0-9_-]{20,80})$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!key) {
    return NextResponse.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: "Sign in, or send your agent key as: Authorization: Bearer sqa_… (copy it from the agent's page in Squircle)." } },
      { status: 401, headers: { ...headers, "WWW-Authenticate": challenge } },
    );
  }
  if (!req.headers.get("content-type")?.startsWith("application/json")) return rpcError(415, -32700, "Send JSON with Content-Type: application/json.");
  const body = await req.text();
  if (body.length > MAX_BODY) return rpcError(413, -32600, "That's more than 1 MB. Send less at once.");
  try {
    const res = await backendFetch("/v1/agent-api/mcp", {
      method: "POST",
      body,
      agentKey: key,
      client: clientInfo(req),
      signal: req.signal,
      timeoutMs: 58_000,
    });
    if (res.status === 202) return new NextResponse(null, { status: 202, headers });
    if (res.status === 401) {
      return NextResponse.json(
        { jsonrpc: "2.0", id: null, error: { code: -32001, message: "That key or sign-in isn't valid any more. Sign in again, or copy a new key from the agent's page in Squircle." } },
        { status: 401, headers: { ...headers, "WWW-Authenticate": `${challenge}, error="invalid_token"` } },
      );
    }
    if (res.status === 429) return rpcError(429, -32000, "Too many requests. Wait a moment and try again.");
    return new NextResponse(res.body, { status: res.status, headers: { ...headers, "Content-Type": "application/json" } });
  } catch {
    return rpcError(502, -32603, "Squircle is unavailable right now. Try again in a minute.");
  }
}

function notHere() {
  return new NextResponse(null, { status: 405, headers: { ...headers, Allow: "POST" } });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: openCors });
}

export const GET = notHere;
export const DELETE = notHere;
export const dynamic = "force-dynamic";
// get_answer can wait up to 50 seconds for a person's reply.
export const maxDuration = 60;

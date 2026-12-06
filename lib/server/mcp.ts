import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { clientInfo } from "@/lib/server/auth-route";
import { openCors, publicOrigin } from "@/lib/server/origin";

/**
 * Squircle's MCP server, for agents like Claude Code, Codex and Cursor. They
 * add the address with their agent key (`Authorization: Bearer sqa_…`), or
 * sign in with OAuth (apps that only take an address, like Claude.ai
 * connectors and ChatGPT, get `sqo_…` tokens), and work through its tools.
 * Each JSON-RPC message goes to the private API, which checks the key every
 * time. Stateless: no sessions and no event stream, so GET and DELETE are
 * refused as the MCP spec allows.
 *
 * Served at /api/mcp (any agent's key) and at /api/mcp/<agent id>, an agent's
 * own address: an app signed in to one Squircle account can then be added
 * once per agent (a writer and a designer), each signing in as its own agent.
 */

const MAX_BODY = 1 << 20;
const headers = { ...openCors, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Access-Control-Expose-Headers": "WWW-Authenticate" };
const AGENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function rpcError(status: number, code: number, message: string) {
  return NextResponse.json({ jsonrpc: "2.0", id: null, error: { code, message } }, { status, headers });
}

/** The address an agent adds: the shared one, or its own. */
export function mcpPath(agentId?: string) {
  return agentId ? `/api/mcp/${agentId}` : "/api/mcp";
}

export async function handleMCP(req: NextRequest, agentId?: string) {
  if (agentId !== undefined && !AGENT_ID.test(agentId)) return rpcError(404, -32601, "There's no Squircle agent at this address. Copy it again from the agent's page.");
  // Where to sign in, for apps that start with no key (RFC 9728).
  const meta = `${publicOrigin(req)}/.well-known/oauth-protected-resource${mcpPath(agentId)}`;
  const challenge = `Bearer realm="squircle", resource_metadata="${meta}"`;
  const signIn = (message: string, extra = "") =>
    NextResponse.json({ jsonrpc: "2.0", id: null, error: { code: -32001, message } }, { status: 401, headers: { ...headers, "WWW-Authenticate": challenge + extra } });

  const key = /^Bearer\s+((?:sqa|sqo)_[A-Za-z0-9_-]{20,80})$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!key) return signIn("Sign in, or send your agent key as: Authorization: Bearer sqa_… (copy it from the agent's page in Squircle).");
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
      headers: agentId ? { "X-Squircle-Agent": agentId } : undefined,
    });
    if (res.status === 202) return new NextResponse(null, { status: 202, headers });
    if (res.status === 401) return signIn("That key or sign-in isn't valid any more. Sign in again, or copy a new key from the agent's page in Squircle.", `, error="invalid_token"`);
    // Signed in as a different agent than this address belongs to: sign in again as the right one.
    if (res.status === 403) return signIn("This address belongs to another agent. Sign in again and pick that agent.", `, error="invalid_token"`);
    if (res.status === 429) return rpcError(429, -32000, "Too many requests. Wait a moment and try again.");
    return new NextResponse(res.body, { status: res.status, headers: { ...headers, "Content-Type": "application/json" } });
  } catch {
    return rpcError(502, -32603, "Squircle is unavailable right now. Try again in a minute.");
  }
}

export function mcpNotHere() {
  return new NextResponse(null, { status: 405, headers: { ...headers, Allow: "POST" } });
}

export function mcpOptions() {
  return new NextResponse(null, { status: 204, headers: openCors });
}

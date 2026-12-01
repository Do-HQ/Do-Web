import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { clientInfo } from "@/lib/server/auth-route";

/**
 * The agent API's public address: connected agents (n8n, Zapier, Make, their
 * own code) call it with their key, `Authorization: Bearer sqa_…`. It forwards
 * to the private API, which checks the key on every request. No cookies are
 * read here, so a browser session can never act through it.
 */

const ID = "[0-9a-fA-F-]{36}";
const ROUTES: [string, RegExp][] = [
  ["GET", /^me$/],
  ["GET", /^tasks$/],
  ["POST", new RegExp(`^runs/${ID}/events$`)],
  ["POST", new RegExp(`^tasks/${ID}/events$`)],
  ["POST", /^reports$/],
  ["POST", /^approvals$/],
  ["GET", new RegExp(`^decisions/${ID}$`)],
];
const MAX_BODY = 1 << 20;
const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

function error(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers });
}

async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const path = (await ctx.params).path.join("/");
  if (!ROUTES.some(([m, re]) => m === req.method && re.test(path))) return error(404, "not_found", "No such endpoint. See the agent's setup page in Squircle.");
  const key = /^Bearer\s+(sqa_[A-Za-z0-9_-]{20,80})$/.exec(req.headers.get("authorization") ?? "")?.[1];
  if (!key) return error(401, "unauthorized", "Send your agent key as: Authorization: Bearer sqa_…");

  let body: string | undefined;
  if (req.method === "POST") {
    if (!req.headers.get("content-type")?.startsWith("application/json")) return error(415, "json_only", "Send JSON with Content-Type: application/json.");
    body = await req.text();
    if (body.length > MAX_BODY) return error(413, "too_large", "That's more than 1 MB. Send less at once.");
  }
  const query = path === "tasks" && req.nextUrl.searchParams.get("all") === "1" ? "?all=1" : "";
  try {
    const res = await backendFetch(`/v1/agent-api/${path}${query}`, {
      method: req.method as "GET" | "POST",
      body,
      agentKey: key,
      client: clientInfo(req),
      signal: req.signal,
    });
    return new NextResponse(res.body, {
      status: res.status,
      headers: { ...headers, "Content-Type": "application/json", ...(res.headers.get("retry-after") ? { "Retry-After": res.headers.get("retry-after")! } : {}) },
    });
  } catch {
    return error(502, "unavailable", "Squircle is unavailable right now. Try again in a minute.");
  }
}

export const GET = handle;
export const POST = handle;
export const dynamic = "force-dynamic";

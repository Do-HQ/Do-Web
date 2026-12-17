import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { activeWorkspace, clearSessionCookies, sessionToken } from "@/lib/server/session";

/**
 * The browser's only door to the API. It forwards an allowlisted set of
 * routes to the Go backend with the service token and the signed-in user,
 * so the backend stays private and the token never reaches the browser.
 */

const ID = "[0-9a-fA-F-]{36}";
const ROUTES: [method: string, pattern: RegExp][] = [
  ["GET", /^me$/],
  ["PATCH", /^me$/],
  ["GET", /^auth\/me$/],
  ["POST", /^workspaces$/],
  ["GET", /^inbox$/],
  ["PATCH", /^inbox$/],
  ["GET", new RegExp(`^projects/${ID}/guests$`)],
  ["POST", new RegExp(`^projects/${ID}/guests$`)],
  ["DELETE", new RegExp(`^projects/${ID}/guests/${ID}$`)],
  ["GET", /^agents$/],
  ["POST", /^agents$/],
  ["GET", /^agents\/activity$/],
  ["GET", /^team$/],
  // Approving an MCP app that signs in with OAuth (the consent page).
  ["GET", /^oauth\/clients\/sqc_[A-Za-z0-9_-]{10,40}$/],
  ["POST", /^oauth\/authorize$/],
  ["PATCH", new RegExp(`^agents/${ID}$`)],
  ["DELETE", new RegExp(`^agents/${ID}$`)],
  ["GET", new RegExp(`^agents/${ID}/permissions$`)],
  ["PUT", new RegExp(`^agents/${ID}/permissions$`)],
  ["POST", /^agents\/pause$/],
  ["POST", /^agents\/connect$/],
  ["GET", new RegExp(`^agents/${ID}/connection$`)],
  ["PATCH", new RegExp(`^agents/${ID}/connection$`)],
  ["POST", new RegExp(`^agents/${ID}/rotate$`)],
  ["POST", new RegExp(`^agents/${ID}/test$`)],
  ["GET", new RegExp(`^agents/${ID}/deliveries$`)],
  ["PUT", /^agents\/rules$/],
  ["GET", /^members$/],
  ["PATCH", /^workspace$/],
  ["DELETE", /^workspace$/],
  ["PATCH", new RegExp(`^members/${ID}$`)],
  ["DELETE", new RegExp(`^members/${ID}$`)],
  ["GET", /^knowledge$/],
  ["PATCH", /^knowledge$/],
  ["POST", /^knowledge$/],
  ["POST", new RegExp(`^knowledge/${ID}/refresh$`)],
  ["DELETE", new RegExp(`^knowledge/${ID}$`)],
  ["GET", /^invites$/],
  ["POST", /^invites$/],
  ["PATCH", new RegExp(`^invites/${ID}$`)],
  ["DELETE", new RegExp(`^invites/${ID}$`)],
  ["POST", new RegExp(`^invites/${ID}/resend$`)],
  ["GET", /^projects$/],
  ["POST", /^projects$/],
  ["POST", /^projects\/draft$/],
  ["GET", new RegExp(`^projects/${ID}$`)],
  ["PATCH", new RegExp(`^projects/${ID}$`)],
  ["POST", new RegExp(`^projects/${ID}/tasks$`)],
  ["POST", new RegExp(`^projects/${ID}/blocks$`)],
  ["PUT", new RegExp(`^projects/${ID}/blocks/order$`)],
  ["PATCH", new RegExp(`^blocks/${ID}$`)],
  ["DELETE", new RegExp(`^blocks/${ID}$`)],
  ["GET", new RegExp(`^projects/${ID}/messages$`)],
  ["GET", new RegExp(`^projects/${ID}/activity$`)],
  // The jotter.
  ["GET", /^notes$/],
  ["POST", /^notes$/],
  ["GET", new RegExp(`^notes/${ID}$`)],
  ["PATCH", new RegExp(`^notes/${ID}$`)],
  ["DELETE", new RegExp(`^notes/${ID}$`)],
  ["POST", new RegExp(`^notes/${ID}/suggest$`)],
  ["GET", /^tasks$/],
  ["POST", new RegExp(`^projects/${ID}/messages$`)],
  ["GET", new RegExp(`^tasks/${ID}$`)],
  ["GET", new RegExp(`^tasks/${ID}/impact$`)],
  ["GET", /^me\/focus$/],
  ["PATCH", new RegExp(`^tasks/${ID}$`)],
  ["DELETE", new RegExp(`^tasks/${ID}$`)],
  ["PUT", new RegExp(`^tasks/${ID}/steps$`)],
  ["GET", /^calendar$/],
  ["GET", /^usage$/],
  ["POST", /^events$/],
  ["PATCH", new RegExp(`^events/${ID}$`)],
  ["DELETE", new RegExp(`^events/${ID}$`)],
  ["POST", new RegExp(`^blocks/${ID}/run$`)],
  ["GET", new RegExp(`^blocks/${ID}/runs$`)],
  ["GET", new RegExp(`^blocks/${ID}/files$`)],
  ["DELETE", new RegExp(`^files/${ID}$`)],
  ["POST", new RegExp(`^files/${ID}/restore$`)],
  ["POST", new RegExp(`^tasks/${ID}/comments$`)],
  ["POST", new RegExp(`^tasks/${ID}/outputs$`)],
  ["DELETE", new RegExp(`^tasks/${ID}/outputs/${ID}$`)],
  ["PATCH", new RegExp(`^messages/${ID}$`)],
  ["DELETE", new RegExp(`^messages/${ID}$`)],
  ["POST", new RegExp(`^tasks/${ID}/run$`)],
  ["POST", new RegExp(`^tasks/${ID}/changes$`)],
  ["POST", new RegExp(`^tasks/${ID}/relay$`)],
  ["GET", /^integrations$/],
  ["POST", /^integrations\/(google|slack|gmail|github|calendar|microsoft|notion)\/start$/],
  ["DELETE", /^integrations\/(google|slack|gmail|github|calendar|microsoft|notion)$/],
  // GitHub code work: a project's repository, a task's branch, diff and pull request.
  ["GET", /^integrations\/github\/repos$/],
  ["POST", /^integrations\/github\/choose$/],
  ["GET", new RegExp(`^projects/${ID}/repo$`)],
  ["PUT", new RegExp(`^projects/${ID}/repo$`)],
  ["DELETE", new RegExp(`^projects/${ID}/repo$`)],
  ["GET", new RegExp(`^tasks/${ID}/code$`)],
  ["PATCH", new RegExp(`^tasks/${ID}/code$`)],
  ["POST", new RegExp(`^tasks/${ID}/code/(dispatch|feedback)$`)],
  ["GET", /^integrations\/slack\/channels$/],
  ["GET", /^integrations\/google\/files$/],
  ["POST", new RegExp(`^blocks/${ID}/files/drive$`)],
  ["POST", new RegExp(`^blocks/${ID}/files/notion$`)],
  ["GET", /^integrations\/notion\/pages$/],
  ["GET", /^me\/calendar$/],
  ["POST", new RegExp(`^tasks/${ID}/share/(google-docs|google-sheets|slack|gmail|microsoft|notion)$`)],
  ["GET", /^billing$/],
  ["POST", /^billing\/(checkout|sync|portal)$/],
  ["GET", /^decisions$/],
  ["POST", new RegExp(`^decisions/${ID}/resolve$`)],
];

const MAX_BODY = 1 << 20;
// A jotter note's canvas holds drawings, which run larger than other JSON.
const MAX_NOTE_BODY = 3 << 20;

const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

function error(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers: noStore });
}

/**
 * Writes must come from our own pages. Browsers send Sec-Fetch-Site on every
 * request; a form or script on another site can't fake "same-origin". Older
 * browsers fall back to comparing Origin with our host.
 */
function sameOrigin(req: NextRequest): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = req.headers.get("origin");
  return !!origin && new URL(origin).host === req.headers.get("host");
}

async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const path = (await ctx.params).path.join("/");
  if (!ROUTES.some(([m, re]) => m === req.method && re.test(path))) {
    return error(404, "not_found", "That doesn't exist.");
  }

  let body: string | undefined;
  if (req.method !== "GET") {
    if (!sameOrigin(req)) return error(403, "cross_site", "Requests must come from Squircle itself.");
    // DELETE may carry a JSON body (a confirmation); everything else that writes must.
    const json = req.headers.get("content-type")?.startsWith("application/json");
    if (req.method !== "DELETE" && !json) return error(415, "json_only", "Send JSON.");
    if (json) body = await req.text();
    if (body && body.length > (path.startsWith("notes/") ? MAX_NOTE_BODY + (64 << 10) : MAX_BODY)) return error(413, "too_large", "That's too much data for one request.");
  }

  const session = await sessionToken();
  if (!session && process.env.NODE_ENV === "production") return error(401, "signed_out", "Sign in to continue.");

  // Only the query string we know about is forwarded.
  const sp = req.nextUrl.searchParams;
  const date = /^\d{4}-\d{2}-\d{2}$/;
  const query =
    (path === "calendar" || path === "me/calendar") && date.test(sp.get("from") ?? "") && date.test(sp.get("to") ?? "")
      ? `?from=${sp.get("from")}&to=${sp.get("to")}`
      : (path === "integrations/google/files" || path === "integrations/notion/pages") && sp.get("q")
        ? `?q=${encodeURIComponent((sp.get("q") ?? "").slice(0, 200))}`
        : path === "tasks" && (sp.get("q") || sp.get("keys"))
          ? sp.get("keys")
            ? `?keys=${encodeURIComponent((sp.get("keys") ?? "").split(",").filter((k) => /^SQ-\d{1,9}$/i.test(k)).slice(0, 100).join(","))}`
            : `?q=${encodeURIComponent((sp.get("q") ?? "").slice(0, 100))}`
        : path.endsWith("/activity") && /^\d{4}-\d{2}-\d{2}T[\d:.]+(Z|[+-]\d{2}:\d{2})$/.test(sp.get("before") ?? "")
          ? `?before=${encodeURIComponent(sp.get("before")!)}`
          : sp.get("all")
            ? "?all=1"
            : "";
  try {
    const res = await backendFetch(`/v1/${path}${query}`, {
      method: req.method as "GET",
      body,
      session,
      workspace: await activeWorkspace(),
      signal: req.signal,
      // Drafting a plan waits on the model, which can be slow on a local machine.
      timeoutMs: path === "projects/draft" || path.endsWith("/suggest") ? 180_000 : path.endsWith("/files/drive") ? 150_000 : path.includes("/share/") ? 60_000 : undefined,
    });
    const out = new NextResponse(res.body, {
      status: res.status,
      headers: { ...noStore, "Content-Type": "application/json", ...(res.headers.get("retry-after") ? { "Retry-After": res.headers.get("retry-after")! } : {}) },
    });
    // An expired or revoked session: drop the cookie so the next page load goes to sign-in.
    if (res.status === 401 && session) clearSessionCookies(out, "session");
    return out;
  } catch {
    return error(502, "api_unreachable", "Squircle can't reach its server right now. Try again in a moment.");
  }
}

export const GET = handle;
export const POST = handle;
export const PATCH = handle;
export const PUT = handle;
export const DELETE = handle;
export const dynamic = "force-dynamic";

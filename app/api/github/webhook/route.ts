import { NextResponse, type NextRequest } from "next/server";
import { backendHeaders, backendURL } from "@/lib/server/backend";

/**
 * The Squircle GitHub App's webhook: pushes, pull requests, checks and
 * reviews on task branches. The body goes to the API byte for byte, because
 * the signature covers the exact bytes; the API checks it with the App's
 * webhook secret.
 */
const EVENTS = new Set(["ping", "push", "pull_request", "pull_request_review", "pull_request_review_comment", "check_suite", "check_run", "installation"]);

export async function POST(req: NextRequest) {
  const sig = req.headers.get("x-hub-signature-256");
  const event = req.headers.get("x-github-event") ?? "";
  if (!sig) return NextResponse.json({ error: "missing signature" }, { status: 400 });
  // Events the app doesn't use are acknowledged so GitHub doesn't retry them.
  if (!EVENTS.has(event)) return NextResponse.json({ ok: true, ignored: event.slice(0, 60) });
  const body = await req.arrayBuffer();
  if (body.byteLength > 5 << 20) return NextResponse.json({ error: "too large" }, { status: 413 });
  try {
    const res = await fetch(backendURL("/v1/github/webhook"), {
      method: "POST",
      headers: {
        ...backendHeaders(),
        "Content-Type": "application/json",
        "X-Hub-Signature-256": sig.slice(0, 200),
        "X-GitHub-Event": event,
        "X-GitHub-Delivery": (req.headers.get("x-github-delivery") ?? "").slice(0, 100),
      },
      body,
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    return new NextResponse(res.body, { status: res.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "api unreachable" }, { status: 502 });
  }
}

export const dynamic = "force-dynamic";

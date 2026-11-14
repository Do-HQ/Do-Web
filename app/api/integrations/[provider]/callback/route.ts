import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { activeWorkspace, sessionToken } from "@/lib/server/session";

/**
 * Slack or Google sends the browser back here after someone allows access.
 * The API checks the state belongs to this person and workspace (so nobody
 * can finish a connection they didn't start) and trades the code for tokens,
 * which never come back to the web app.
 */
const PROVIDERS = new Set(["google", "slack"]);

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const q = req.nextUrl.searchParams;
  const back = (key: "connected" | "error", value: string) => {
    const url = new URL("/settings/integrations", req.url);
    url.searchParams.set(key, value);
    if (key === "error") url.searchParams.set("tool", provider);
    return NextResponse.redirect(url, { status: 303, headers: { "Cache-Control": "no-store" } });
  };
  if (!PROVIDERS.has(provider)) return back("error", "unavailable");
  if (q.get("error")) return back("error", q.get("error") === "access_denied" ? "cancelled" : "failed");
  const code = q.get("code") ?? "";
  const state = q.get("state") ?? "";
  if (!code || !state || code.length > 2048 || state.length > 256) return back("error", "failed");

  const session = await sessionToken();
  if (!session && process.env.NODE_ENV === "production") return NextResponse.redirect(new URL("/sign-in", req.url), 303);
  try {
    const res = await backendFetch(`/v1/integrations/${provider}/finish`, {
      method: "POST",
      body: { code, state },
      session,
      workspace: await activeWorkspace(),
      timeoutMs: 20_000,
    });
    if (res.ok) return back("connected", provider);
    const data = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
    return back("error", data?.error?.code ?? "failed");
  } catch {
    return back("error", "unreachable");
  }
}

export const dynamic = "force-dynamic";

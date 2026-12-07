import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { activeWorkspace, sessionToken } from "@/lib/server/session";

/**
 * Slack or Google sends the browser back here after someone allows access.
 * The API checks the state belongs to this person and workspace (so nobody
 * can finish a connection they didn't start) and trades the code for tokens,
 * which never come back to the web app.
 */
const PROVIDERS = new Set(["google", "slack", "gmail", "github", "calendar", "microsoft", "notion"]);

/** Where to go back to: onboarding sets this before leaving, so it can carry on. Only our own pages. */
const BACK_COOKIE = "sq_connect_back";
const BACK_PATHS = ["/onboarding", "/settings/connections"];

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const q = req.nextUrl.searchParams;
  const wanted = req.cookies.get(BACK_COOKIE)?.value ?? "";
  const path = BACK_PATHS.find((p) => wanted === p) ?? "/settings/connections";
  const back = (key: "connected" | "error" | "pending", value: string, extra?: Record<string, string>) => {
    // Picking a GitHub account happens on the Connections page, wherever it started.
    const to = value === "github-choose" ? "/settings/connections" : path;
    const url = new URL(to, req.url);
    url.searchParams.set(key, value);
    if (key === "error") url.searchParams.set("tool", provider);
    for (const [k, v] of Object.entries(extra ?? {})) url.searchParams.set(k, v);
    if (to === "/onboarding") url.searchParams.set("step", "tools");
    const res = NextResponse.redirect(url, { status: 303, headers: { "Cache-Control": "no-store" } });
    res.cookies.delete(BACK_COOKIE);
    return res;
  };
  if (!PROVIDERS.has(provider)) return back("error", "unavailable");
  if (q.get("error")) return back("error", q.get("error") === "access_denied" ? "cancelled" : "failed");
  const code = q.get("code") ?? "";
  const state = q.get("state") ?? "";
  // GitHub comes back here after installing the app (installation_id), after
  // someone asks an organization owner to install it (setup_action=request,
  // no installation yet), and after signing in to link an installation that
  // already exists (code and state only).
  const installationId = provider === "github" ? (q.get("installation_id") ?? "") : "";
  const setupAction = provider === "github" ? (q.get("setup_action") ?? "") : "";
  if (provider === "github" && !state) {
    // Changed on GitHub's own pages, or an owner approving someone's request
    // from GitHub: nothing to finish here. If it was an approval, GitHub's
    // webhook links it to the workspace that asked; the page shows where it stands.
    return back("connected", "github-check");
  }
  if (installationId && !/^\d{1,20}$/.test(installationId)) return back("error", "failed");
  if (!code || !state || code.length > 2048 || state.length > 256) return back("error", "failed");

  const session = await sessionToken();
  if (!session && process.env.NODE_ENV === "production") return NextResponse.redirect(new URL("/sign-in", req.url), 303);
  try {
    const res = await backendFetch(`/v1/integrations/${provider}/finish`, {
      method: "POST",
      body: { code, state, ...(installationId ? { installationId } : {}), ...(setupAction ? { setupAction } : {}) },
      session,
      workspace: await activeWorkspace(),
      timeoutMs: 20_000,
    });
    if (res.ok) {
      const out = (await res.json().catch(() => null)) as { requested?: boolean; choose?: string; installations?: { id: number; account: string }[] } | null;
      if (out?.requested) return back("pending", provider);
      // Installed on several GitHub accounts: the page asks which one.
      if (out?.choose && out.installations?.length) {
        const accounts = out.installations.map((i) => `${i.id}:${i.account}`).join(",");
        return back("pending", "github-choose", { token: out.choose, accounts });
      }
      return back("connected", provider);
    }
    const data = (await res.json().catch(() => null)) as { error?: { code?: string } } | null;
    return back("error", data?.error?.code ?? "failed");
  } catch {
    return back("error", "unreachable");
  }
}

export const dynamic = "force-dynamic";

import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { clientInfo, noStore } from "@/lib/server/auth-route";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/server/session";
import { decodePending, isProvider, OAUTH_COOKIE, sameState } from "@/lib/server/oauth";

type Verified = { token: string; expiresAt: string; isNew: boolean; hasWorkspace: boolean };

/**
 * The provider sends the browser back here. Check the state against this
 * browser's cookie, let the API trade the code for a verified email, then
 * start the session exactly like an emailed code does.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const q = req.nextUrl.searchParams;
  // The Squircle GitHub App doubles as "Sign in with GitHub". After someone
  // installs it (or asks an org owner to), GitHub sends them to the App's
  // first callback URL, which may be this one: hand it to the connection's
  // callback instead of treating it as a sign-in.
  if (provider === "github" && (q.has("installation_id") || q.has("setup_action"))) {
    return NextResponse.redirect(new URL("/api/integrations/github/callback" + req.nextUrl.search, req.url), { status: 303, headers: noStore });
  }
  const pending = decodePending(req.cookies.get(OAUTH_COOKIE)?.value);

  const go = (path: string, setup?: (res: NextResponse) => void) => {
    const res = NextResponse.redirect(new URL(path, req.url), { status: 303, headers: noStore });
    // One use only, whatever happens.
    res.cookies.delete(OAUTH_COOKIE);
    setup?.(res);
    return res;
  };
  const back = (error: string) => {
    const url = new URLSearchParams({ error, provider });
    if (pending?.next) url.set("next", pending.next);
    return go(`/sign-in?${url}`);
  };

  if (!isProvider(provider)) return back("unavailable");
  // The person said no at the provider's screen.
  if (q.get("error")) return back(q.get("error") === "access_denied" ? "cancelled" : "failed");
  const state = q.get("state") ?? "";
  const code = q.get("code") ?? "";
  if (!pending || pending.p !== provider || !state || !sameState(state, pending.state)) return back("expired");
  if (!code) return back("failed");

  let res: Response;
  try {
    res = await backendFetch(`/v1/auth/oauth/${provider}/finish`, {
      method: "POST",
      body: { code, verifier: pending.verifier, nonce: pending.nonce },
      client: clientInfo(req),
      timeoutMs: 20_000,
    });
  } catch {
    return back("unreachable");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const c = (data as { error?: { code?: string } } | null)?.error?.code;
    return back(c === "email_unverified" ? "unverified" : c === "provider_off" ? "unavailable" : c === "slow_down" ? "slow_down" : "failed");
  }
  const v = data as Verified;
  const next = pending.next;
  // Coming from an invite: go straight back to it, it joins the workspace.
  const to = (v.isNew || !v.hasWorkspace) && !next?.startsWith("/invite/") ? `/onboarding${next ? `?next=${encodeURIComponent(next)}` : ""}` : (next ?? "/home");
  return go(to, (r) => r.cookies.set(SESSION_COOKIE, v.token, sessionCookieOptions(new Date(v.expiresAt))));
}

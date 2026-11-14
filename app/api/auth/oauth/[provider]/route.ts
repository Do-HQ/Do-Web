import { NextResponse, type NextRequest } from "next/server";
import { backend } from "@/lib/server/backend";
import { clientInfo, noStore } from "@/lib/server/auth-route";
import { encodePending, isProvider, OAUTH_COOKIE, oauthCookieOptions, safeNext } from "@/lib/server/oauth";

type Start = { url: string; state: string; verifier: string; nonce: string };

/** "Continue with Google/GitHub": remember the return trip in a cookie and go to the provider. */
export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  const back = (error: string) => {
    const url = new URL("/sign-in", req.url);
    url.searchParams.set("error", error);
    url.searchParams.set("provider", provider);
    if (next) url.searchParams.set("next", next);
    return NextResponse.redirect(url, { status: 303, headers: noStore });
  };
  if (!isProvider(provider)) return back("unavailable");
  // Started from our own pages (or typed in), never from another site.
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return back("failed");

  let start: Start;
  try {
    start = await backend<Start>(`/v1/auth/oauth/${provider}/start`, { method: "POST", body: {}, client: clientInfo(req) });
  } catch (e) {
    return back((e as { code?: string }).code === "provider_off" ? "unavailable" : "unreachable");
  }
  const res = NextResponse.redirect(start.url, { status: 303, headers: noStore });
  res.cookies.set(OAUTH_COOKIE, encodePending({ p: provider, state: start.state, verifier: start.verifier, nonce: start.nonce, next }), oauthCookieOptions);
  return res;
}

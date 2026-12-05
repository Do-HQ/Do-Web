import { NextResponse, type NextRequest } from "next/server";

/**
 * Route guard (Next.js 16 "proxy", formerly middleware). It only checks
 * whether a session cookie is present, which is cheap; the API checks that the
 * session is real on every request and clears the cookie if it isn't.
 */
const COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-sq_session" : "sq_session";

// Pages for people who are signed out.
const AUTH_PAGES = ["/sign-in", "/sign-up", "/verify"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const signedIn = req.cookies.has(COOKIE);

  if (AUTH_PAGES.some((p) => pathname === p)) {
    return signedIn
      ? NextResponse.redirect(new URL("/home", req.url))
      : NextResponse.next();
  }

  if (!signedIn) {
    const url = new URL("/sign-in", req.url);
    // Only same-site paths are kept, so ?next= can't send people to another site.
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Everything in the app needs a session; the landing page, legal pages, API routes and assets don't.
  matcher: [
    "/home",
    "/inbox",
    "/needs",
    "/agents",
    "/team",
    "/oauth/:path*",
    "/projects",
    "/calendar",
    "/settings/:path*",
    "/p/:path*",
    "/new/:path*",
    "/onboarding",
    "/sign-in",
    "/sign-up",
    "/verify",
  ],
};

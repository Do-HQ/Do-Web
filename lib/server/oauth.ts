import "server-only";

import { timingSafeEqual } from "node:crypto";

/**
 * Google / GitHub sign-in, browser side of the round trip. While the person is
 * at the provider, this browser holds a short-lived httpOnly cookie with the
 * state, PKCE verifier and nonce. The callback only accepts a return whose
 * state matches it, so nobody can finish a sign-in in someone else's browser.
 */
const prod = process.env.NODE_ENV === "production";
export const OAUTH_COOKIE = prod ? "__Host-sq_oauth" : "sq_oauth";
export const PROVIDERS = ["google", "github"] as const;
export type Provider = (typeof PROVIDERS)[number];

export function isProvider(p: string): p is Provider {
  return (PROVIDERS as readonly string[]).includes(p);
}

export type PendingOAuth = { p: Provider; state: string; verifier: string; nonce: string; next: string | null };

// 10 minutes is plenty to pick an account; after that, start again.
export const oauthCookieOptions = { httpOnly: true, secure: prod, sameSite: "lax" as const, path: "/", maxAge: 600 };

export function encodePending(v: PendingOAuth): string {
  return Buffer.from(JSON.stringify(v)).toString("base64url");
}

export function decodePending(raw: string | undefined): PendingOAuth | null {
  if (!raw || raw.length > 2048) return null;
  try {
    const v = JSON.parse(Buffer.from(raw, "base64url").toString()) as PendingOAuth;
    if (!isProvider(v.p) || typeof v.state !== "string" || typeof v.verifier !== "string" || typeof v.nonce !== "string") return null;
    return v;
  } catch {
    return null;
  }
}

export function sameState(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Only same-site paths after sign-in, so ?next= can't send people elsewhere. */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\") || next.length > 512) return null;
  return next;
}

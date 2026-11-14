"use client";

/**
 * The email waiting for its code, carried from the email screen to /verify.
 * Kept in this tab's sessionStorage (not the URL, so it doesn't end up in
 * history, logs or referrers) and cleared once signed in.
 */
const KEY = "squircle.pending-email";

export function rememberEmail(email: string, devCode?: string) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ email, devCode, at: Date.now() }));
  } catch {
    /* private mode: the verify screen will ask for the email again */
  }
}

export function pendingEmail(): { email: string; devCode?: string } | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null") as { email: string; devCode?: string; at: number } | null;
    // A code expires after 10 minutes; so does this.
    if (!v || Date.now() - v.at > 10 * 60_000) return null;
    return v;
  } catch {
    return null;
  }
}

export function forgetEmail() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** Only same-site paths are allowed after sign-in, so ?next= can't send people elsewhere. */
export function safeNext(next: string | null): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  return next;
}

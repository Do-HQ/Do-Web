import "server-only";

import { NextResponse, type NextRequest } from "next/server";

/** Shared checks for the sign-in routes. */

export const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

export function jsonError(status: number, code: string, message: string) {
  return NextResponse.json({ error: { code, message } }, { status, headers: noStore });
}

/** Sign-in requests must come from our own pages (blocks cross-site form posts). */
export function sameOrigin(req: NextRequest): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site) return site === "same-origin";
  const origin = req.headers.get("origin");
  return !!origin && new URL(origin).host === req.headers.get("host");
}

/** The browser's address, from the platform's proxy header (first hop), for rate limits. */
export function clientInfo(req: NextRequest) {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return { ip: fwd || req.headers.get("x-real-ip") || "", userAgent: req.headers.get("user-agent") ?? "" };
}

export async function readJSON<T>(req: NextRequest): Promise<T | null> {
  if (!req.headers.get("content-type")?.startsWith("application/json")) return null;
  const text = await req.text();
  if (text.length > 4096) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

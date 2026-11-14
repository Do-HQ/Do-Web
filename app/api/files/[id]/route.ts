import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { activeWorkspace, sessionToken } from "@/lib/server/session";

/**
 * A file's bytes, relayed from the private API with its safety headers: the
 * API only marks safe types (images, PDF, audio, video, plain text) as
 * inline; everything else downloads. ?download=1 always downloads.
 */
const ID = /^[0-9a-fA-F-]{36}$/;
const PASS = ["content-type", "content-disposition", "content-length", "cache-control", "content-security-policy"];

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!ID.test(id)) return new Response(null, { status: 404 });
  const session = await sessionToken();
  if (!session && process.env.NODE_ENV === "production") return new Response(null, { status: 401 });

  const download = req.nextUrl.searchParams.get("download") ? "?download=1" : "";
  let res: Response;
  try {
    res = await backendFetch(`/v1/files/${id}/content${download}`, { session, workspace: await activeWorkspace(), signal: req.signal, timeoutMs: 60_000 });
  } catch {
    return new Response(null, { status: 502 });
  }
  if (!res.ok) return new Response(null, { status: res.status, headers: { "Cache-Control": "no-store" } });

  const headers = new Headers({
    "X-Content-Type-Options": "nosniff",
    // The API sends a stricter policy per file; this is the fallback.
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'self'; sandbox",
    // Only our own pages may show a file in a frame (the file viewer).
    "X-Frame-Options": "SAMEORIGIN",
  });
  for (const h of PASS) {
    const v = res.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new Response(res.body, { headers });
}

export const dynamic = "force-dynamic";

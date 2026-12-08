import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";

/**
 * A blog picture, relayed from the private API. Anyone can see it, like the
 * post it belongs to. A picture never changes once uploaded, so browsers and
 * shared caches can keep it for a year.
 */
const ID = /^[0-9a-fA-F-]{36}$/;
const TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!ID.test(id)) return new Response(null, { status: 404 });

  let res: Response;
  try {
    res = await backendFetch(`/v1/blog/images/${id}`, { signal: req.signal });
  } catch {
    return new Response(null, { status: 502 });
  }
  const type = res.headers.get("content-type") ?? "";
  // Only real picture types are passed on, never anything a browser might run.
  if (!res.ok || !TYPES.has(type)) return new Response(null, { status: res.ok ? 404 : res.status, headers: { "Cache-Control": "no-store" } });

  return new Response(res.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}

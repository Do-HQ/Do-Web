import type { NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";
import { activeWorkspace, sessionToken } from "@/lib/server/session";

/**
 * Someone's photo, relayed from the private API. The URL carries the photo's
 * version (?v=), so browsers can keep it for a year; it's private, so shared
 * caches never store it. The API only serves it to people who share a
 * workspace with its owner.
 */
const ID = /^[0-9a-fA-F-]{36}$/;
const TYPES = new Set(["image/png", "image/jpeg", "image/webp"]);

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!ID.test(id)) return new Response(null, { status: 404 });
  const session = await sessionToken();
  if (!session && process.env.NODE_ENV === "production") return new Response(null, { status: 401 });

  let res: Response;
  try {
    res = await backendFetch(`/v1/users/${id}/avatar`, { session, workspace: await activeWorkspace(), signal: req.signal });
  } catch {
    return new Response(null, { status: 502 });
  }
  const type = res.headers.get("content-type") ?? "";
  // Only real image types are passed on, never anything a browser might run.
  if (!res.ok || !TYPES.has(type)) return new Response(null, { status: res.ok ? 404 : res.status, headers: { "Cache-Control": "no-store" } });

  return new Response(res.body, {
    headers: {
      "Content-Type": type,
      "Cache-Control": "private, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
    },
  });
}

import { NextResponse, type NextRequest } from "next/server";
import { backendHeaders, backendURL } from "@/lib/server/backend";
import { activeWorkspace, sessionToken } from "@/lib/server/session";

/**
 * Uploads one file to a Files block. The bytes stream straight through to the
 * API (no JSON, no buffering here); the API checks the size, decides the type
 * from the bytes and stores it.
 */
const ID = /^[0-9a-fA-F-]{36}$/;
const MAX = 25 << 20;
const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

const error = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status, headers: noStore });

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!ID.test(id)) return error(404, "not_found", "That doesn't exist.");
  // Same rule as every other write: only our own pages may upload.
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  if (site ? site !== "same-origin" : !origin || new URL(origin).host !== req.headers.get("host")) {
    return error(403, "cross_site", "Requests must come from Squircle itself.");
  }
  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > MAX) return error(413, "too_large", "Files can be up to 25 MB.");
  if (!req.body) return error(400, "empty", "That file is empty.");

  const session = await sessionToken();
  if (!session && process.env.NODE_ENV === "production") return error(401, "signed_out", "Sign in to continue.");

  const name = (req.headers.get("x-file-name") ?? "file").slice(0, 1000);
  const headers: Record<string, string> = {
    ...backendHeaders(session, undefined, await activeWorkspace()),
    "Content-Type": "application/octet-stream",
    "X-File-Name": name,
  };
  if (length) headers["Content-Length"] = String(length);
  try {
    const res = await fetch(backendURL(`/v1/blocks/${id}/files`), {
      method: "POST",
      headers,
      body: req.body,
      // Streams the request body instead of reading it all first.
      duplex: "half",
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(5 * 60_000)]),
      cache: "no-store",
    } as RequestInit);
    return new NextResponse(res.body, { status: res.status, headers: { ...noStore, "Content-Type": "application/json" } });
  } catch {
    return error(502, "api_unreachable", "Squircle can't reach its server right now. Try again in a moment.");
  }
}

export const dynamic = "force-dynamic";

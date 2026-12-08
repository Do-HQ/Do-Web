import { NextResponse, type NextRequest } from "next/server";
import { backendHeaders, backendURL } from "@/lib/server/backend";
import { blogImagePath } from "@/lib/blog-post";
import { sessionToken } from "@/lib/server/session";

/**
 * Uploads one picture for the blog (a post's cover, or a picture inside a
 * post). The bytes go straight through to the API, which lets only site
 * admins in, checks the size and reads the picture's type from its bytes.
 * Answers with the address the picture is served at.
 */
const MAX = 5 << 20;
const noStore = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

const error = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status, headers: noStore });

export async function POST(req: NextRequest) {
  // Same rule as every other write: only our own pages may upload.
  const site = req.headers.get("sec-fetch-site");
  const origin = req.headers.get("origin");
  if (site ? site !== "same-origin" : !origin || new URL(origin).host !== req.headers.get("host")) {
    return error(403, "cross_site", "Requests must come from Squircle itself.");
  }
  const length = Number(req.headers.get("content-length") ?? "0");
  if (length > MAX) return error(413, "too_large", "Pictures can be up to 5 MB. Choose a smaller one.");
  if (!req.body) return error(400, "empty", "That picture is empty.");

  const session = await sessionToken();
  if (!session && process.env.NODE_ENV === "production") return error(401, "signed_out", "Sign in to continue.");

  const headers: Record<string, string> = { ...backendHeaders(session), "Content-Type": "application/octet-stream" };
  if (length) headers["Content-Length"] = String(length);
  try {
    const res = await fetch(backendURL("/v1/admin/blog/images"), {
      method: "POST",
      headers,
      body: req.body,
      // Streams the request body instead of reading it all first.
      duplex: "half",
      signal: AbortSignal.any([req.signal, AbortSignal.timeout(60_000)]),
      cache: "no-store",
    } as RequestInit);
    const data = (await res.json().catch(() => null)) as { id?: string; error?: { code?: string; message?: string } } | null;
    if (!res.ok || !data?.id) {
      return error(res.ok ? 502 : res.status, data?.error?.code ?? "unknown", res.status < 500 && data?.error?.message ? data.error.message : "The picture didn't upload. Try again.");
    }
    return NextResponse.json({ url: blogImagePath(data.id) }, { status: 201, headers: noStore });
  } catch {
    return error(502, "api_unreachable", "Squircle can't reach its server right now. Try again in a moment.");
  }
}

export const dynamic = "force-dynamic";

import { NextResponse, type NextRequest } from "next/server";
import { backendFetch } from "@/lib/server/backend";

/**
 * Email-in: the mail provider's inbound webhook (Postmark's JSON, or a plain
 * {from, to, subject, text, html}) posts each email sent to an agent's
 * address here. The secret in the path is checked by the private API, which
 * puts the email on the agent's task.
 */
export async function POST(req: NextRequest, ctx: { params: Promise<{ secret: string }> }) {
  const { secret } = await ctx.params;
  const body = await req.text();
  if (body.length > 2 << 20) return NextResponse.json({ error: "too large" }, { status: 413 });
  try {
    const res = await backendFetch("/v1/inbound/email", { method: "POST", body, headers: { "X-Squircle-Inbound-Secret": secret } });
    // The provider retries on errors; a 404 means a wrong secret, so it stops.
    return new NextResponse(res.body, { status: res.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 });
  }
}

export const dynamic = "force-dynamic";

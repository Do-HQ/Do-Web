import { NextResponse, type NextRequest } from "next/server";
import { backendHeaders, backendURL } from "@/lib/server/backend";

/**
 * Stripe's webhook. The body goes to the API byte for byte, because the
 * signature covers the exact bytes; the API checks it with the webhook secret.
 */
export async function POST(req: NextRequest) {
  const sig = req.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "missing signature" }, { status: 400 });
  const body = await req.arrayBuffer();
  if (body.byteLength > 1 << 20) return NextResponse.json({ error: "too large" }, { status: 413 });
  try {
    const res = await fetch(backendURL("/v1/billing/webhook"), {
      method: "POST",
      headers: { ...backendHeaders(), "Content-Type": "application/json", "Stripe-Signature": sig.slice(0, 1000) },
      body,
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
    return new NextResponse(res.body, { status: res.status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "api unreachable" }, { status: 502 });
  }
}

export const dynamic = "force-dynamic";

import type { NextRequest } from "next/server";
import { backendHeaders, backendURL } from "@/lib/server/backend";
import { activeWorkspace, sessionToken } from "@/lib/server/session";

/**
 * Live updates for the browser as a Server-Sent Events stream. The Next.js
 * server holds the WebSocket to the private Go API and relays each event, so
 * the browser never connects to the API itself.
 */
export const dynamic = "force-dynamic";

const ID = /^[0-9a-fA-F-]{36}$/;

export async function GET(req: NextRequest) {
  const project = req.nextUrl.searchParams.get("project");
  if (project && !ID.test(project)) return new Response("Not found", { status: 404 });
  const session = await sessionToken();
  if (!session && process.env.NODE_ENV === "production") return new Response("Sign in to continue.", { status: 401 });

  const workspace = await activeWorkspace();
  const url = backendURL(`/v1/ws${project ? `?project=${project}` : ""}`).replace(/^http/, "ws");
  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      const send = (chunk: string) => {
        if (open) controller.enqueue(encoder.encode(chunk));
      };
      const close = () => {
        if (!open) return;
        open = false;
        clearInterval(beat);
        ws.close();
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      // Node's WebSocket (undici) accepts headers as a non-standard option.
      const ws = new WebSocket(url, { headers: backendHeaders(session, undefined, workspace) } as unknown as string[]);
      ws.onopen = () => send(`event: ready\ndata: {}\n\n`);
      ws.onmessage = (e) => send(`data: ${typeof e.data === "string" ? e.data : ""}\n\n`);
      ws.onclose = close;
      ws.onerror = close;

      // A comment line every 25s keeps proxies from closing an idle stream.
      const beat = setInterval(() => send(`: keep-alive\n\n`), 25_000);
      req.signal.addEventListener("abort", close);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

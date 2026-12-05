import "server-only";

/**
 * The only code that talks to the Go API. It runs on the Next.js server,
 * never in the browser (the `server-only` import makes the build fail if a
 * client component imports it), so the service token can't leak.
 *
 * Layering: component -> hook (TanStack Query) -> service (browser fetch to
 * /api/v1/...) -> Next.js route handler or server component -> backend() -> Go.
 */

export class BackendError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

type Options = {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** The signed-in user's session token (from their cookie). */
  session?: string | null;
  /** The open workspace (from its cookie); the API checks membership. */
  workspace?: string | null;
  /** For sign-in rate limits: the browser's address and user agent. */
  client?: { ip?: string; userAgent?: string };
  /** A connected agent's own key (for the agent API). */
  agentKey?: string;
  /** More headers to send (the inbound email secret). */
  headers?: Record<string, string>;
  signal?: AbortSignal;
  timeoutMs?: number;
};

function config() {
  const base = process.env.SQUIRCLE_API_URL;
  const token = process.env.SQUIRCLE_SERVICE_TOKEN;
  if (!base || !token) throw new Error("SQUIRCLE_API_URL and SQUIRCLE_SERVICE_TOKEN must be set (see .env.example)");
  const url = new URL(base);
  // In production, traffic to the API must be encrypted unless it stays on a private network.
  const privateHost = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)|\.internal$/.test(url.hostname);
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:" && !privateHost) {
    throw new Error("SQUIRCLE_API_URL must use https:// in production");
  }
  return { base: base.replace(/\/$/, ""), token };
}

export function backendHeaders(session?: string | null, client?: Options["client"], workspace?: string | null): Record<string, string> {
  const { token } = config();
  const h: Record<string, string> = { Authorization: `Bearer ${token}`, Accept: "application/json" };
  if (session) h["X-Squircle-Session"] = session;
  if (workspace) h["X-Squircle-Workspace"] = workspace;
  if (client?.ip) h["X-Squircle-Client-IP"] = client.ip;
  if (client?.userAgent) h["X-Squircle-User-Agent"] = client.userAgent.slice(0, 300);
  return h;
}

export function backendURL(path: string): string {
  return `${config().base}${path}`;
}

/** Raw call, for the proxy route: returns the Go response as is. */
export async function backendFetch(path: string, opts: Options = {}): Promise<Response> {
  const headers = backendHeaders(opts.session, opts.client, opts.workspace);
  if (opts.agentKey) headers["X-Squircle-Agent-Key"] = opts.agentKey;
  if (opts.headers) Object.assign(headers, opts.headers);
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  const timeout = AbortSignal.timeout(opts.timeoutMs ?? 15_000);
  return fetch(backendURL(path), {
    method: opts.method ?? "GET",
    headers,
    body: opts.body === undefined ? undefined : typeof opts.body === "string" ? opts.body : JSON.stringify(opts.body),
    signal: opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout,
    cache: "no-store",
  });
}

/** Typed call for server components: returns parsed JSON or throws BackendError. */
export async function backend<T>(path: string, opts: Options = {}): Promise<T> {
  const res = await backendFetch(path, opts);
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } } | null)?.error;
    throw new BackendError(res.status, err?.code ?? "unknown", err?.message ?? `API error ${res.status}`);
  }
  return data as T;
}

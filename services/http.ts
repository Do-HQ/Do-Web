/**
 * Browser-side transport. Every service goes through here, and here only
 * talks to our own Next.js server (/api/v1/...), never to the Go API: the
 * browser has no token and no way to reach the backend directly.
 */

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
  /** Worth retrying: rate limits, timeouts, and server or network trouble. */
  get retryable() {
    return this.status === 429 || this.status >= 500 || this.status === 0;
  }
}

type Method = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

export async function request<T>(path: string, init: { method?: Method; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/v1/${path}`, {
      method: init.method ?? "GET",
      headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      signal: init.signal,
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch (e) {
    if ((e as Error).name === "AbortError") throw e;
    throw new ApiError(0, "offline", "You seem to be offline. Check your connection and try again.");
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } } | null)?.error;
    // Session expired or revoked, or signed in without a workspace yet: go where the person can fix it.
    // Never from sign-in pages or onboarding themselves, so this can't loop.
    const here = typeof window === "undefined" ? null : window.location.pathname;
    if (here && !/^\/(sign-in|sign-up|verify|onboarding|invite)(\/|$)/.test(here)) {
      if (res.status === 401 && err?.code === "signed_out") {
        window.location.assign(`/sign-in?next=${encodeURIComponent(here)}`);
      } else if (err?.code === "no_workspace") {
        window.location.assign("/onboarding");
      }
    }
    throw new ApiError(res.status, err?.code ?? "unknown", err?.message ?? "Something went wrong. Try again.");
  }
  return data as T;
}

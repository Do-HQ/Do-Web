import "server-only";

import { backend } from "./backend";
import { isProvider, type Provider } from "./oauth";

/** Which sign-in buttons to show: only providers the API has keys for. */
export async function signInProviders(): Promise<Provider[]> {
  try {
    const r = await backend<{ providers: string[] }>("/v1/auth/providers", { timeoutMs: 3000 });
    return r.providers.filter(isProvider);
  } catch {
    // API down: email still explains itself; the buttons would only fail.
    return [];
  }
}

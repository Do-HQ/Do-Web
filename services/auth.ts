import { ApiError, request } from "./http";
import type { ApiPrefs, ApiProfile } from "@/lib/api/types";

/** Sign-in calls go to /api/auth/* (our server sets and clears the session cookie there). */
async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`/api/auth/${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    credentials: "same-origin",
    cache: "no-store",
  }).catch(() => {
    throw new ApiError(0, "offline", "You seem to be offline. Check your connection and try again.");
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiError(res.status, err?.code ?? "unknown", err?.message ?? "Something went wrong. Try again.");
  }
  return data as T;
}

export type Workspace = { id: string; name: string; role: string };
export type WorkKind = "agency" | "startup" | "marketing" | "nonprofit" | "other";

export const authService = {
  /** Email a 6-digit code. In development the API also returns it as devCode. */
  sendCode: (email: string) => post<{ sent: boolean; devCode?: string }>("code", { email }),
  verify: (email: string, code: string) =>
    post<{ user: { name: string; email: string }; isNew: boolean; hasWorkspace: boolean }>("verify", { email, code }),
  signOut: () => post<void>("sign-out", {}),
  me: () => request<{ user: ApiProfile; workspaces: Workspace[] }>("auth/me"),
  setName: (name: string) => request<ApiProfile>("me", { method: "PATCH", body: { name } }),
  updateProfile: (patch: { name?: string; title?: string; avatar?: string; prefs?: ApiPrefs }) => request<ApiProfile>("me", { method: "PATCH", body: patch }),
  /** End every session on every device, this one included. */
  signOutEverywhere: () => post<void>("sign-out-everywhere", {}),
  deleteAccount: () => post<void>("delete-account", { confirm: "DELETE" }),
  renameWorkspace: (name: string) => request<{ name: string }>("workspace", { method: "PATCH", body: { name } }),
  deleteWorkspace: (confirm: string) => request<void>("workspace", { method: "DELETE", body: { confirm } }),
  /** kind: what the team does (agency, startup...); picks the starter agents. */
  createWorkspace: (args: string | { name: string; kind?: WorkKind }) =>
    request<Workspace>("workspaces", { method: "POST", body: typeof args === "string" ? { name: args } : args }),
  /** Join a workspace from an invite link (opens it, too). */
  acceptInvite: (token: string) => post<Workspace>("invite", { token }),
  /** Open another of your workspaces. */
  switchWorkspace: (id: string) => post<void>("workspace", { id }),
};

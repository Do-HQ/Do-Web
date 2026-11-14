import type { Metadata } from "next";
import { InviteAccept, type InviteInfo } from "@/components/auth/invite-accept";
import { backend, BackendError } from "@/lib/server/backend";
import { sessionToken } from "@/lib/server/session";
import { signInProviders } from "@/lib/server/providers";

export const metadata: Metadata = { title: "You're invited", robots: { index: false } };

/** An invite link. Shows whose workspace it is before anyone signs in, then joins it. */
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let info: InviteInfo | null = null;
  let unreachable = false;
  try {
    info = await backend<InviteInfo>("/v1/auth/invite", { method: "POST", body: { token } });
  } catch (e) {
    unreachable = !(e instanceof BackendError && e.status === 404);
  }
  const session = await sessionToken();
  let me: { email: string; name: string } | null = null;
  if (session && info) {
    me = await backend<{ user: { email: string; name: string } }>("/v1/auth/me", { session })
      .then((r) => r.user)
      .catch(() => null);
  }
  const providers = info?.status === "open" && !me ? await signInProviders() : [];
  return <InviteAccept token={token} info={info} me={me} unreachable={unreachable} providers={providers} />;
}

"use client";

import { type } from "@/components/ui/page";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { useAcceptInvite, useSendCode } from "@/hooks/api/use-auth";
import { authService } from "@/services/auth";
import type { Provider } from "@/lib/server/oauth";
import { AuthItem, AuthStack, SubmitButton, TextLink } from "./auth-ui";
import { FieldMessage } from "./fields";
import { rememberEmail } from "./pending";
import { ProviderLinks } from "./provider-links";

export type InviteInfo = {
  workspace: string;
  invitedBy: string;
  email: string;
  role: "admin" | "member" | "guest";
  status: "open" | "expired" | "accepted" | "cancelled";
};

const ROLE: Record<InviteInfo["role"], string> = { admin: "an admin", member: "a member", guest: "a guest" };

function Header({ title, lead }: { title: React.ReactNode; lead: React.ReactNode }) {
  return (
    <AuthItem className="mb-7 text-center">
      <h1 className={`text-balance ${type.title}`}>{title}</h1>
      <p className={`mt-2 text-pretty ${type.lead}`}>{lead}</p>
    </AuthItem>
  );
}

export function InviteAccept({
  token,
  info,
  me,
  unreachable,
  providers,
}: {
  token: string;
  info: InviteInfo | null;
  me: { email: string; name: string } | null;
  unreachable: boolean;
  providers: Provider[];
}) {
  const here = `/invite/${token}`;

  if (!info) {
    return (
      <AuthStack className="text-center">
        <Header
          title={unreachable ? "We can't open this invite right now" : "This invite link isn't valid"}
          lead={unreachable ? "Squircle can't reach its server. Try again in a moment." : "Check that you copied the whole link, or ask your teammate to send a new one."}
        />
        <AuthItem>
          <TextLink href="/sign-in">Go to sign in</TextLink>
        </AuthItem>
      </AuthStack>
    );
  }

  if (info.status !== "open") {
    const lead = {
      accepted: "This invite was already used. If it was you, sign in to open the workspace.",
      expired: `Invites last 14 days. Ask ${info.invitedBy} to send a new one.`,
      cancelled: `${info.invitedBy} cancelled this invite, or sent a newer one. Check your email for the latest.`,
    }[info.status];
    return (
      <AuthStack className="text-center">
        <Header title={info.status === "accepted" ? "Invite already used" : "This invite has ended"} lead={lead} />
        <AuthItem>
          <TextLink href={me ? "/home" : "/sign-in"}>{me ? "Go to Squircle" : "Go to sign in"}</TextLink>
        </AuthItem>
      </AuthStack>
    );
  }

  const title = <>Join {info.workspace}</>;
  const lead = (
    <>
      {info.invitedBy} invited <span className="text-ink-2">{info.email}</span> to join as {ROLE[info.role]}.
    </>
  );

  if (me && me.email !== info.email) return <WrongAccount title={title} lead={lead} me={me.email} invited={info.email} next={here} />;
  if (me) return <Join token={token} title={title} lead={lead} hasName={!!me.name} />;
  return <SignInToJoin email={info.email} title={title} lead={lead} next={here} providers={providers} />;
}

/** Signed in as the invited address: one button. */
function Join({ token, title, lead, hasName }: { token: string; title: React.ReactNode; lead: React.ReactNode; hasName: boolean }) {
  const router = useRouter();
  const qc = useQueryClient();
  const accept = useAcceptInvite();
  return (
    <AuthStack>
      <Header title={title} lead={lead} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          accept.mutate(token, {
            onSuccess: () => {
              qc.clear();
              // New here: just their name (the workspace already exists), then in.
              router.replace(hasName ? "/home" : "/onboarding?next=/home");
              router.refresh();
            },
          });
        }}
      >
        <AuthItem>
          <SubmitButton pending={accept.isPending || accept.isSuccess} pendingLabel="Joining">
            Join workspace <ArrowRight size={14} />
          </SubmitButton>
          <FieldMessage id="join-msg" error={accept.error?.message ?? null} />
        </AuthItem>
      </form>
    </AuthStack>
  );
}

/** Signed out: email a code to the invited address straight away, or use Google/GitHub. */
function SignInToJoin({ email, title, lead, next, providers }: { email: string; title: React.ReactNode; lead: React.ReactNode; next: string; providers: Provider[] }) {
  const router = useRouter();
  const send = useSendCode();
  return (
    <AuthStack>
      <Header title={title} lead={lead} />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send.mutate(email, {
            onSuccess: (r) => {
              rememberEmail(email, r.devCode);
              router.push(`/verify?next=${encodeURIComponent(next)}`);
            },
          });
        }}
        className="flex flex-col gap-2"
      >
        <AuthItem>
          <SubmitButton pending={send.isPending} pendingLabel="Sending code">
            Email a code to {email.length > 28 ? "me" : email}
          </SubmitButton>
          <FieldMessage id="send-msg" error={send.error?.message ?? null} />
        </AuthItem>
        {providers.length > 0 && (
          <AuthItem>
            <ProviderLinks providers={providers} next={next} verb="Join" />
            <p className="mt-2.5 text-pretty text-center text-[12px] text-faint">Use the account for {email}.</p>
          </AuthItem>
        )}
      </form>
    </AuthStack>
  );
}

/** Signed in, but as someone else: say so, and offer to switch. */
function WrongAccount({ title, lead, me, invited, next }: { title: React.ReactNode; lead: React.ReactNode; me: string; invited: string; next: string }) {
  const [pending, setPending] = useState(false);
  return (
    <AuthStack>
      <Header title={title} lead={lead} />
      <AuthItem className="flex flex-col gap-3">
        <p className="text-pretty text-center text-[13px] text-muted">
          You&apos;re signed in as <span className="text-ink-2">{me}</span>. Sign in as {invited} to join.
        </p>
        <Button
          variant="soft"
          size="lg"
          className="h-10 w-full"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            await authService.signOut().catch(() => null);
            window.location.assign(`/sign-in?next=${encodeURIComponent(next)}`);
          }}
        >
          {pending ? "Signing out…" : `Sign out and continue as ${invited.length > 24 ? "them" : invited}`}
        </Button>
        <p className="text-center text-[12px]">
          <TextLink href="/home">Stay as {me.split("@")[0]}</TextLink>
        </p>
      </AuthItem>
    </AuthStack>
  );
}

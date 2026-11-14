"use client";

import { type } from "@/components/ui/page";
import { useState } from "react";
import type { Provider } from "@/lib/server/oauth";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, CaretDown } from "@/components/ui/icons";
import { useSendCode } from "@/hooks/api/use-auth";
import { springSoft } from "@/lib/motion";
import { AuthItem, AuthStack, SubmitButton, TextLink } from "./auth-ui";
import { TextField } from "./fields";
import { ProviderLinks } from "./provider-links";
import { emailError } from "./validate";
import { rememberEmail, safeNext } from "./pending";

const COPY = {
  "sign-in": { title: "Work, without the overhead.", lead: "Good to see you again.", other: "Don't have an account?", otherLink: "Sign up", otherHref: "/sign-up" },
  "sign-up": { title: "Start with clarity.", lead: "Straight to the value.", other: "Already have an account?", otherLink: "Log in", otherHref: "/sign-in" },
} as const;

/** Why a Google/GitHub round trip came back without signing in (set by the callback route). */
function providerError(error: string | null, provider: string | null): string | null {
  if (!error) return null;
  const name = provider === "github" ? "GitHub" : provider === "google" ? "Google" : "that account";
  switch (error) {
    case "cancelled":
      return `Sign-in with ${name} was cancelled.`;
    case "unverified":
      return `Your ${name} account has no verified email. Verify it there, or continue with your email.`;
    case "expired":
      return "That sign-in took too long, or started in another browser. Try again.";
    case "unavailable":
      return `Sign-in with ${name} isn't available. Continue with your email.`;
    case "unreachable":
      return "Squircle can't reach its server right now. Try again in a moment.";
    case "slow_down":
      return "Too many attempts. Wait a moment and try again.";
    default:
      return `We couldn't sign you in with ${name}. Try again, or continue with your email.`;
  }
}

/**
 * Sign in and sign up are one passwordless flow: enter your email, get a
 * 6-digit code, or continue with Google or GitHub. Only the words differ.
 */
export function EmailForm({ mode, providers }: { mode: "sign-in" | "sign-up"; providers: Provider[] }) {
  const c = COPY[mode];
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [moreOpen, setMoreOpen] = useState(true);
  const note = providerError(params.get("error"), params.get("provider"));
  const send = useSendCode();

  const error = touched ? emailError(email) : null;
  const serverError = send.error?.message ?? null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (emailError(email)) return;
    send.mutate(email.trim(), {
      onSuccess: (r) => {
        rememberEmail(email.trim(), r.devCode);
        router.push(`/verify${next ? `?next=${encodeURIComponent(next)}` : ""}`);
      },
    });
  };

  return (
    <AuthStack>
      <AuthItem className="mb-7 text-center">
        <h1 className={`text-balance ${type.title}`}>{c.title}</h1>
        <p className={`mt-2 text-pretty ${type.lead}`}>{c.lead}</p>
      </AuthItem>

      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        <AuthItem>
          <TextField
            id="email"
            label="Email address"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            placeholder="you@company.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched(true)}
            error={error ?? serverError}
            hint="Use your work email so teammates can find you."
          />
        </AuthItem>

        <AuthItem className="flex flex-col gap-2.5">
          <SubmitButton pending={send.isPending} pendingLabel="Sending code">
            Continue with email
            <ArrowRight size={14} />
          </SubmitButton>
          <p className="text-center text-[12px] text-muted">
            {c.other} <TextLink href={`${c.otherHref}${next ? `?next=${encodeURIComponent(next)}` : ""}`}>{c.otherLink}</TextLink>
          </p>
        </AuthItem>

        {providers.length > 0 && (
          <AuthItem className="flex flex-col items-center">
            <button
              type="button"
              aria-expanded={moreOpen}
              onClick={() => setMoreOpen((v) => !v)}
              className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[12px] text-faint transition-colors hover:text-ink-2"
            >
              Other sign-in options
              <motion.span animate={{ rotate: moreOpen ? 180 : 0 }} transition={springSoft} className="inline-flex">
                <CaretDown size={11} />
              </motion.span>
            </button>
            <AnimatePresence initial={false}>
              {moreOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={springSoft}
                  className="w-full overflow-hidden"
                >
                  <div className="pt-2">
                    <ProviderLinks providers={providers} next={next} verb={mode === "sign-up" ? "Sign up" : "Sign in"} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </AuthItem>
        )}
        <AnimatePresence>
          {note && (
            <motion.p role="alert" initial={{ opacity: 0, y: -2 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="-mt-2 text-pretty text-center text-[12px] text-muted">
              {note}
            </motion.p>
          )}
        </AnimatePresence>
      </form>
    </AuthStack>
  );
}

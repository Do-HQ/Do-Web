"use client";

import { type } from "@/components/ui/page";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useQueryClient } from "@tanstack/react-query";
import { useSendCode, useVerifyCode } from "@/hooks/api/use-auth";
import { AuthItem, AuthStack, SubmitButton, TextLink } from "./auth-ui";
import { CodeInput } from "./code-input";
import { FieldMessage } from "./fields";
import { forgetEmail, rememberEmail, safeNext } from "./pending";

const KEY = "squircle.pending-email";
const RESEND_AFTER = 30;

// Read the pending email from this tab's storage without a hydration mismatch.
const subscribe = () => () => {};
const readRaw = () => {
  try {
    return sessionStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export function VerifyForm() {
  const router = useRouter();
  const qc = useQueryClient();
  const next = safeNext(useSearchParams().get("next"));
  const raw = useSyncExternalStore(subscribe, readRaw, () => null);
  const pending = useMemo(() => {
    try {
      return raw ? (JSON.parse(raw) as { email: string; devCode?: string }) : null;
    } catch {
      return null;
    }
  }, [raw]);
  const [devCode, setDevCode] = useState<string | undefined>(undefined);
  const shownDevCode = devCode ?? pending?.devCode;

  const [code, setCode] = useState("");
  const [wait, setWait] = useState(RESEND_AFTER);
  const verify = useVerifyCode();
  const resend = useSendCode();
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const submit = (value = code) => {
    if (!pending || value.length !== 6 || verify.isPending) return;
    setMessage(null);
    verify.mutate(
      { email: pending.email, code: value },
      {
        onSuccess: (r) => {
          forgetEmail();
          qc.clear();
          // Coming from an invite: go straight back to it, it joins the workspace.
          const needsSetup = (r.isNew || !r.hasWorkspace) && !next?.startsWith("/invite/");
          router.replace(needsSetup ? `/onboarding${next ? `?next=${encodeURIComponent(next)}` : ""}` : (next ?? "/home"));
          router.refresh();
        },
        onError: (e) => {
          setMessage(e.message);
          setCode("");
        },
      },
    );
  };

  if (!pending) {
    return (
      <AuthStack className="text-center">
        <AuthItem>
          <h1 className={`text-balance ${type.title}`}>Let&apos;s start again</h1>
          <p className={`mt-2 text-pretty ${type.lead}`}>This code request has expired, or it was opened in another tab.</p>
        </AuthItem>
        <AuthItem className="mt-6">
          <TextLink href="/sign-in">Enter your email</TextLink>
        </AuthItem>
      </AuthStack>
    );
  }

  return (
    <AuthStack>
      <AuthItem className="mb-7 text-center">
        <h1 className={`text-balance ${type.title}`}>Check your email</h1>
        <p className={`mt-2 text-pretty ${type.lead}`}>
          We sent a 6-digit code to <span className="font-medium text-ink">{pending.email}</span>.
        </p>
        <p className="mt-1">
          <TextLink href="/sign-in" className="text-[12px]">
            Change email
          </TextLink>
        </p>
      </AuthItem>

      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex flex-col gap-5"
      >
        <AuthItem className="flex flex-col items-center">
          <CodeInput
            value={code}
            onChange={(v) => {
              setCode(v);
              if (message) setMessage(null);
              if (v.length === 6) submit(v);
            }}
            invalid={!!message}
            disabled={verify.isPending}
            describedBy="code-msg"
          />
          <div className="w-full text-center">
            <FieldMessage id="code-msg" error={message} />
          </div>
        </AuthItem>

        <AuthItem>
          <SubmitButton pending={verify.isPending} pendingLabel="Checking" disabled={code.length !== 6}>
            Verify code
          </SubmitButton>
        </AuthItem>

        <AuthItem className="text-center text-[12px] text-muted">
          {wait > 0 ? (
            <span className="tabular-nums">Resend code in {wait}s</span>
          ) : (
            <button
              type="button"
              disabled={resend.isPending}
              onClick={() =>
                resend.mutate(pending.email, {
                  onSuccess: (r) => {
                    rememberEmail(pending.email, r.devCode);
                    setDevCode(r.devCode);
                    setWait(RESEND_AFTER);
                    setMessage(null);
                  },
                  onError: (e) => setMessage(e.message),
                })
              }
              className="font-medium text-ink-2 underline decoration-ghost underline-offset-[3px] hover:text-ink"
            >
              {resend.isPending ? "Sending…" : "Send a new code"}
            </button>
          )}
        </AuthItem>

        <AnimatePresence>
          {shownDevCode && (
            <motion.div initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <AuthItem className="flex items-center justify-between gap-3 rounded-lg bg-hover-soft px-3 py-2.5 text-[12px] text-muted">
                <span>
                  Development: no email is sent. Your code is{" "}
                  <span className="font-semibold tabular-nums text-ink">
                    {shownDevCode.slice(0, 3)} {shownDevCode.slice(3)}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCode(shownDevCode);
                    submit(shownDevCode);
                  }}
                  className="shrink-0 font-medium text-accent-ink hover:underline">
                  Fill in
                </button>
              </AuthItem>
            </motion.div>
          )}
        </AnimatePresence>
      </form>
    </AuthStack>
  );
}

"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Key } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { type } from "@/components/ui/page";
import { useConnectAgent } from "@/hooks/api/use-agents";
import { useIsAdmin } from "@/hooks/api/use-workspace";
import type { AgentPlatform, ApiConnection } from "@/lib/api/types";
import { rise, spring, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { CopyField } from "./copy";
import {
  PICKABLE,
  PLATFORMS,
  PlatformMark,
  isA2A,
  isMCP,
  isRelayed,
} from "./platforms";
import { SetupGuide } from "./setup-guide";

/**
 * Connecting an agent that runs somewhere else, as its own page: pick where
 * it runs and name it, then get its key and a step-by-step setup for that
 * platform (an importable workflow for n8n), with the webhook tested in place.
 */
export function ConnectView() {
  const admin = useIsAdmin();
  const params = useSearchParams();
  const first = params.get("platform") as AgentPlatform | null;
  const [platform, setPlatform] = useState<AgentPlatform>(
    first && PICKABLE.includes(first) ? first : "claude-code",
  );
  const [done, setDone] = useState<ApiConnection | null>(null);

  if (!admin) {
    return (
      <Shell>
        <h1 className={type.title}>Connect an agent</h1>
        <p className="text-[13px] text-muted">
          Only workspace admins can connect agents. Ask one of them to add it.
        </p>
      </Shell>
    );
  }

  return (
    <Shell>
      <AnimatePresence mode="wait" initial={false}>
        {done ? (
          <motion.div
            key="setup"
            variants={stagger(0.06)}
            initial="hidden"
            animate="show"
            exit="exit"
            className="flex flex-col gap-12"
          >
            <Setup conn={done} />
          </motion.div>
        ) : (
          <motion.div
            key="form"
            variants={stagger(0.05)}
            initial="hidden"
            animate="show"
            exit="exit"
            className="flex flex-col gap-12"
          >
            <ConnectForm
              platform={platform}
              setPlatform={setPlatform}
              onConnected={setDone}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 justify-center px-4 pb-24 pt-8 sm:px-6 sm:pt-16">
      <div className="flex w-full max-w-[600px] flex-col gap-3">{children}</div>
    </main>
  );
}

/* ---------- Step 1: where it runs, what it's called ---------- */

function ConnectForm({
  platform,
  setPlatform,
  onConnected,
}: {
  platform: AgentPlatform;
  setPlatform: (p: AgentPlatform) => void;
  onConnected: (c: ApiConnection) => void;
}) {
  const connect = useConnectAgent();
  const [name, setName] = useState("");
  const [job, setJob] = useState("");
  const submit = () =>
    name.trim() &&
    connect.mutate(
      { name: name.trim(), job: job.trim(), platform },
      { onSuccess: onConnected },
    );

  return (
    <>
      <motion.header variants={rise} className="flex flex-col gap-2">
        <h1 className={type.title}>Connect an agent</h1>
        <p className="max-w-[560px] text-pretty text-[15px] leading-relaxed text-muted">
          For agents that run somewhere else, like Claude Code or an n8n
          workflow. They pick up their tasks here, the team sees what they do,
          and they ask here before anything risky.
        </p>
      </motion.header>

      <motion.section variants={rise} className="flex flex-col gap-3">
        <h2 className={type.section}>Where it runs</h2>
        <div
          role="radiogroup"
          aria-label="Where it runs"
          className="-mx-2 grid grid-cols-2 gap-0.5 sm:grid-cols-4"
        >
          {PICKABLE.map((p) => {
            const on = p === platform;
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setPlatform(p)}
                className={cn(
                  "group relative flex flex-col items-start gap-3 rounded-[14px] p-3 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/40",
                  !on && "hover:bg-hover-soft",
                )}
              >
                {on && (
                  <motion.span
                    layoutId="platform-pick"
                    transition={spring}
                    className="absolute inset-0 rounded-[14px] bg-selected"
                  />
                )}
                <PlatformMark
                  platform={p}
                  size={30}
                  className="relative transition-transform duration-200 group-active:scale-95"
                />
                <span className="relative flex min-w-0 flex-col">
                  <span
                    className={cn(
                      "truncate text-[13px] font-medium",
                      on ? "text-ink" : "text-ink-2",
                    )}
                  >
                    {PLATFORMS[p].name}
                  </span>
                  <span className="truncate text-[12px] text-faint">
                    {PLATFORMS[p].blurb}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </motion.section>

      <motion.form
        variants={rise}
        className="flex flex-col gap-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label className="flex flex-col gap-2">
          <span className="font-medium text-ink">Name</span>
          <input
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="Lead finder"
            className="h-10 w-full rounded-[10px] bg-hover-soft px-3 text-[16px] font-medium text-ink outline-none transition-colors placeholder:font-normal placeholder:text-ghost focus:bg-hover sm:h-10 sm:text-[15px]"
          />
        </label>
        <label className="flex flex-col gap-2">
          <span className="font-medium text-ink">What it does</span>
          <input
            value={job}
            onChange={(e) => setJob(e.target.value)}
            maxLength={300}
            placeholder="Finds new leads every morning and adds them to the CRM"
            className="h-10 w-full rounded-[10px] bg-hover-soft px-3 text-[16px] font-medium text-ink outline-none transition-colors placeholder:font-normal placeholder:text-ghost focus:bg-hover sm:h-10 sm:text-[15px]"
          />
        </label>
        <div className="flex items-center justify-between gap-3 pt-2">
          <span className="hidden text-[12px] text-faint sm:block">
            You&apos;ll get its key and setup steps next.
          </span>
          <Button
            type="submit"
            variant="accent"
            size="lg"
            className="gap-1.5 max-sm:w-full"
            disabled={!name.trim() || connect.isPending}
          >
            {connect.isPending
              ? "Connecting…"
              : `Connect to ${PLATFORMS[platform].name.replace(" Agent SDK", "").replace(" Agents", "")}`}
            {!connect.isPending && <ArrowRight size={14} />}
          </Button>
        </div>
      </motion.form>
    </>
  );
}

/* ---------- Step 2: its key and how to set it up ---------- */

function Setup({ conn }: { conn: ApiConnection }) {
  const a = conn.agent;
  const platform = (a.platform || "custom") as AgentPlatform;
  const p = PLATFORMS[platform] ?? PLATFORMS.custom;
  const noCode =
    platform === "n8n" || platform === "zapier" || platform === "make";
  const mcp = isMCP(platform);
  // MCP apps and A2A agents only need their key; no webhook or signing secret.
  const keyOnly = mcp || isA2A(platform);
  // A tool someone runs by hand needs no key: its work is relayed or emailed in.
  const relayed = isRelayed(platform);
  return (
    <>
      <motion.header variants={rise} className="flex items-center gap-4">
        <span className="relative">
          <PlatformMark platform={platform} size={44} />
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ ...spring, delay: 0.25 }}
            className="absolute -bottom-1 -right-1 flex size-[18px] items-center justify-center rounded-full bg-[#12B76A] ring-[2.5px] ring-bg"
          >
            <svg
              viewBox="0 0 12 12"
              width="9"
              height="9"
              fill="none"
              stroke="#fff"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M2.5 6.2 5 8.5l4.5-5" />
            </svg>
          </motion.span>
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className={cn(type.title, "truncate")}>{a.name} is connected</h1>
          <p className="text-pretty text-[15px] leading-relaxed text-muted">
            {relayed
              ? "Here's how its work gets into Squircle."
              : isA2A(platform)
                ? "Now point it at Squircle. It sends work in with this key."
                : mcp
                  ? `Now add Squircle to ${p.name}. It takes a minute.`
                  : `Now set it up in ${p.name}. It takes a couple of minutes.`}
          </p>
        </div>
      </motion.header>

      {!relayed && (
        <motion.section
          variants={rise}
          className="flex flex-col gap-4 rounded-[16px] bg-hover-soft p-4 sm:p-5"
        >
          <div className="flex items-start gap-2.5">
            <Key size={15} className="mt-px shrink-0 text-ink-2" />
            <p className="text-sm leading-relaxed text-ink-2">
              <span className="font-medium text-ink">Copy the key now.</span>{" "}
              For your security it&apos;s only shown once; you can make a new
              one any time.
              {(noCode || keyOnly) &&
                " It's already filled into the steps below."}
            </p>
          </div>
          {keyOnly ? (
            <CopyField
              label="Agent key"
              value={conn.key ?? ""}
              className="[&>div]:bg-bg"
            />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <CopyField
                  label="Agent key"
                  value={conn.key ?? ""}
                  className="[&>div]:bg-bg"
                />
                <CopyField
                  label="Signing secret"
                  value={conn.webhookSecret}
                  secret
                  className="[&>div]:bg-bg"
                />
              </div>
              <CopyField
                label="API address"
                value={conn.apiBase}
                className="[&>div]:bg-bg"
              />
            </>
          )}
        </motion.section>
      )}

      <motion.section variants={rise} className="flex flex-col gap-5">
        <h2 className={type.section}>
          {relayed
            ? "How it works"
            : isA2A(platform)
              ? "How to send work"
              : mcp
                ? `Add it to ${p.name}`
                : `Set it up in ${p.name}`}
        </h2>
        <SetupGuide
          platform={platform}
          agentId={a.id}
          agentName={a.name}
          apiBase={conn.apiBase}
          agentKey={conn.key}
          webhookUrl={conn.webhookUrl}
          inboxAddress={conn.inboxAddress}
        />
      </motion.section>

      <motion.footer
        variants={rise}
        className="flex flex-col-reverse items-stretch justify-between gap-3 pt-2 sm:flex-row sm:items-center"
      >
        <span className="text-[12px] text-faint">
          You can come back to these steps on its page.
        </span>
        <Button asChild variant="accent" size="lg" className="gap-1.5">
          <Link href={`/agents?agent=${a.id}`}>
            Open {a.name}
            <ArrowRight size={14} />
          </Link>
        </Button>
      </motion.footer>
    </>
  );
}

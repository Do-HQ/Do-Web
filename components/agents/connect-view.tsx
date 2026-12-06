"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, GithubLogo, Key, Plus } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { type } from "@/components/ui/page";
import { useConnectAgent } from "@/hooks/api/use-agents";
import { useIsAdmin, useRoleLoaded } from "@/hooks/api/use-workspace";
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
  SIGN_IN_PLATFORMS,
} from "./platforms";
import { SetupGuide } from "./setup-guide";

/**
 * Connecting an agent that runs somewhere else, as its own page: pick where
 * it runs and name it, then get its key and a step-by-step setup for that
 * platform (an importable workflow for n8n), with the webhook tested in place.
 */
export function ConnectView() {
  const admin = useIsAdmin();
  const roleLoaded = useRoleLoaded();
  const params = useSearchParams();
  const first = params.get("platform") as AgentPlatform | null;
  const [platform, setPlatform] = useState<AgentPlatform>(
    first && PICKABLE.includes(first) ? first : "claude-code",
  );
  const [done, setDone] = useState<ApiConnection | null>(null);

  if (!roleLoaded) return <Shell wide>{null}</Shell>;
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
    <Shell wide={!done}>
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
            className="flex flex-col gap-10"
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

const field =
  "w-full resize-none rounded-[9px] bg-bg px-3 py-2 text-[16px] leading-snug text-ink outline-none transition-shadow placeholder:text-faint focus:ring-2 focus:ring-accent/30 sm:text-[13px]";

function Shell({
  children,
  wide,
}: {
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <main className="flex flex-1 justify-center px-4 pb-24 pt-8 sm:px-6 sm:pt-16">
      <div
        className={cn(
          "flex w-full flex-col gap-3 transition-[max-width] duration-300",
          wide ? "max-w-[960px]" : "max-w-[600px]",
        )}
      >
        {children}
      </div>
    </main>
  );
}

/* ---------- Step 1: where it runs, what it's called ---------- */

/** The platforms, grouped the way people think about them. */
const GROUPS: { label: string; platforms: AgentPlatform[] }[] = [
  { label: "AI assistants", platforms: ["claude-ai", "chatgpt"] },
  {
    label: "Coding agents",
    platforms: ["claude-code", "codex", "cursor", "mcp"],
  },
  { label: "Automations", platforms: ["n8n", "zapier", "make"] },
  {
    label: "Agents you build",
    platforms: ["claude", "openai", "langgraph", "crewai", "custom", "a2a"],
  },
  { label: "By hand", platforms: ["relayed"] },
];

const CODING: AgentPlatform[] = ["claude-code", "codex", "cursor"];
const NO_CODE: AgentPlatform[] = ["n8n", "zapier", "make"];

/** How the agent talks to Squircle, in a line. */
function howItConnects(p: AgentPlatform) {
  if (isRelayed(p))
    return "No key or setup: paste or email its work in, and it shows up on the task.";
  if (isA2A(p))
    return "Sends work into Squircle with its own key, over the A2A protocol.";
  if (p === "claude-ai" || p === "chatgpt")
    return `Add it in ${PLATFORMS[p].name} with a link and sign in. No code or key. It picks up its tasks, knows your workspace, and asks before anything risky.`;
  if (isMCP(p))
    return "Adds Squircle as an MCP server, then picks up its tasks and asks before anything risky. No webhook needed.";
  if (NO_CODE.includes(p))
    return "Gets its tasks by webhook and reports back. You get step-by-step setup, with the webhook tested in place.";
  return "Gets its tasks by signed webhook and reports progress back over the API.";
}

/** A name to start from, so connecting can be one click. */
const defaultName = (p: AgentPlatform) =>
  ["mcp", "relayed", "a2a", "custom"].includes(p) ? "" : PLATFORMS[p].name;

const JOB_HINT: Partial<Record<AgentPlatform, string>> = {
  "claude-ai": "Writes our blog posts, emails and social captions",
  chatgpt: "Makes images for posts and ads",
  "claude-code": "Fixes bugs and builds features in the web app",
  codex: "Fixes bugs and builds features in the web app",
  cursor: "Fixes bugs and builds features in the web app",
  n8n: "Finds new leads every morning and adds them to the CRM",
  zapier: "Posts new signups to Slack and the CRM",
  make: "Turns form answers into tasks and invoices",
  relayed: "Writes first drafts of blog posts",
};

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
  const [name, setName] = useState(defaultName(platform));
  const [touched, setTouched] = useState(false);
  const [job, setJob] = useState("");
  const [instructions, setInstructions] = useState("");
  const [asks, setAsks] = useState("");
  // Instructions and rules are optional: tucked away until asked for, so connecting stays two fields.
  const [rulesOpen, setRulesOpen] = useState(false);
  const p = PLATFORMS[platform];
  const formRef = useRef<HTMLFormElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  // On phones the form sits below the list; a bar keeps the next step in reach until it's on screen.
  const [formVisible, setFormVisible] = useState(false);
  useEffect(() => {
    const el = formRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => setFormVisible(e.isIntersecting),
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const toForm = () => {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    nameRef.current?.focus({ preventScroll: true });
  };
  const pick = (next: AgentPlatform) => {
    setPlatform(next);
    // Follow the platform until someone types their own name.
    if (!touched) setName(defaultName(next));
  };
  const submit = () =>
    name.trim() &&
    connect.mutate(
      {
        name: name.trim(),
        job: job.trim(),
        platform,
        instructions: instructions.trim(),
        // One rule per line.
        approval: asks
          .split("\n")
          .map((x) => x.trim())
          .filter(Boolean),
      },
      { onSuccess: onConnected },
    );

  return (
    <>
      <motion.header variants={rise} className="flex flex-col gap-2">
        <h1 className={type.title}>Connect an agent</h1>
        <p className="max-w-[560px] text-pretty text-[15px] leading-relaxed text-muted">
          For agents that run somewhere else. They pick up their tasks here, the
          team sees what they do, and they ask before anything risky.
        </p>
      </motion.header>

      <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
        <motion.div
          variants={rise}
          role="radiogroup"
          aria-label="Where it runs"
          className="flex flex-col gap-7"
        >
          {GROUPS.map((g) => (
            <section key={g.label} className="flex flex-col gap-1.5">
              <h2 className="px-1 text-[12px] font-medium text-faint">
                {g.label}
              </h2>
              <div className="-mx-1.5 grid gap-0.5 sm:grid-cols-2">
                {g.platforms
                  .filter((x) => PICKABLE.includes(x))
                  .map((x) => {
                    const on = x === platform;
                    return (
                      <button
                        key={x}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => pick(x)}
                        className={cn(
                          "group relative flex items-center gap-3 rounded-[12px] px-2.5 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/40",
                          !on && "hover:bg-hover-soft",
                        )}
                      >
                        {on && (
                          <motion.span
                            layoutId="platform-pick"
                            transition={spring}
                            className="absolute inset-0 rounded-[12px] bg-selected"
                          />
                        )}
                        <PlatformMark
                          platform={x}
                          size={28}
                          className="relative shrink-0 transition-transform duration-200 group-active:scale-95"
                        />
                        <span className="relative flex min-w-0 flex-col">
                          <span
                            className={cn(
                              "truncate text-[13px] font-medium",
                              on ? "text-ink" : "text-ink-2",
                            )}
                          >
                            {PLATFORMS[x].name}
                          </span>
                          <span className="truncate text-[12px] text-faint">
                            {PLATFORMS[x].blurb}
                          </span>
                        </span>
                      </button>
                    );
                  })}
              </div>
            </section>
          ))}
        </motion.div>

        <motion.form
          ref={formRef}
          variants={rise}
          className="flex scroll-mt-6 flex-col gap-4 rounded-[16px] bg-hover-soft p-4 lg:sticky lg:top-6"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.div
              key={platform}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
              className="flex flex-col gap-3"
            >
              <div className="flex items-center gap-3">
                <PlatformMark platform={platform} size={32} />
                <div className="flex min-w-0 flex-col">
                  <span className="truncate font-semibold text-ink">
                    {p.name}
                  </span>
                  <span className="truncate text-[12px] text-faint">
                    {p.blurb}
                  </span>
                </div>
              </div>
              <p className="leading-relaxed text-ink-2">
                {howItConnects(platform)}
              </p>
              {CODING.includes(platform) && (
                <p className="flex items-start gap-1 text-[12px] leading-relaxed text-muted">
                  <GithubLogo size={13} className="mt-1 shrink-0" />
                  Link a GitHub repository to a project, and its code tasks get
                  their own branch and pull request.
                </p>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-ink">Name</span>
              <input
                ref={nameRef}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setTouched(true);
                }}
                maxLength={40}
                placeholder="Lead finder"
                className="h-9 w-full rounded-[9px] bg-bg px-3 text-[16px] text-ink outline-none transition-shadow placeholder:text-faint focus:ring-2 focus:ring-accent/30 sm:text-[13px]"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-medium text-ink">
                What it does{" "}
                <span className="font-normal text-faint">· optional</span>
              </span>
              <textarea
                value={job}
                onChange={(e) => setJob(e.target.value)}
                maxLength={300}
                rows={2}
                placeholder={
                  JOB_HINT[platform] ??
                  "Researches companies before sales calls"
                }
                className={field}
              />
            </label>
            <AnimatePresence initial={false} mode="popLayout">
              {rulesOpen ? (
                <motion.div
                  key="rules"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
                  className="flex flex-col gap-4 overflow-hidden px-1 pb-2"
                >
                  <label className="flex flex-col gap-1.5">
                    <span className="font-medium text-ink">
                      How it should work
                    </span>
                    <textarea
                      autoFocus
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      maxLength={4000}
                      rows={3}
                      placeholder="Write in British English. Keep drafts under 300 words."
                      className={field}
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="font-medium text-ink">
                      Ask a person before it{" "}
                      <span className="font-normal text-faint">
                        · one per line
                      </span>
                    </span>
                    <textarea
                      value={asks}
                      onChange={(e) => setAsks(e.target.value)}
                      rows={2}
                      placeholder={
                        "Posting on social media\nSending anything to a client"
                      }
                      className={field}
                    />
                  </label>
                </motion.div>
              ) : (
                <motion.button
                  key="add"
                  type="button"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setRulesOpen(true)}
                  className="-mx-1 flex items-center gap-1.5 self-start rounded-[8px] px-1 py-0.5 text-[13px] font-medium text-muted transition-colors hover:text-ink"
                >
                  <Plus size={13} />
                  Add instructions and rules
                </motion.button>
              )}
            </AnimatePresence>
          </div>

          <div className="flex flex-col gap-2">
            <Button
              type="submit"
              variant="accent"
              size="lg"
              className="w-full gap-1.5"
              disabled={!name.trim() || connect.isPending}
            >
              {connect.isPending
                ? "Connecting…"
                : `Connect ${name.trim() || p.name}`}
              {!connect.isPending && <ArrowRight size={14} />}
            </Button>
            <span className="text-center text-[12px] text-faint">
              {SIGN_IN_PLATFORMS.includes(platform)
                ? `You'll get its link next. No code or key.`
                : "You'll get its key and setup steps next."}
            </span>
          </div>
        </motion.form>
      </div>

      <AnimatePresence>
        {!formVisible && (
          <motion.div
            initial={{ y: "120%" }}
            animate={{ y: 0 }}
            exit={{ y: "120%" }}
            transition={spring}
            className="fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 lg:hidden"
          >
            <button
              type="button"
              onClick={toForm}
              className="flex h-12 w-full items-center gap-3 rounded-[14px] bg-ink px-3 text-left text-bg active:scale-[0.99]"
            >
              <PlatformMark platform={platform} size={26} />
              <span className="min-w-0 flex-1 truncate text-[14px] font-medium">
                Continue with {p.name}
              </span>
              <ArrowRight size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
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
  // Claude and ChatGPT sign in at the agent's own link: no key to copy.
  const signIn = SIGN_IN_PLATFORMS.includes(platform);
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
                : signIn
                  ? `Now add it in ${p.name}. It takes a minute, and there's no code.`
                  : mcp
                    ? `Now add Squircle to ${p.name}. It takes a minute.`
                    : `Now set it up in ${p.name}. It takes a couple of minutes.`}
          </p>
        </div>
      </motion.header>

      {!relayed && !signIn && (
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

      <motion.section variants={rise} className="flex flex-col gap-5 ">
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

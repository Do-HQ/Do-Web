"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { format, isToday, differenceInDays } from "date-fns";
import { ListChecks, Plus, X } from "@/components/ui/icons";
import { useIsWide } from "@/hooks/use-media";
import { Sheet, CloseButton } from "@/components/ui/dialog";
import TextareaAutosize from "react-textarea-autosize";
import { easeOut, rise, springLayout } from "@/lib/motion";
import { SplitDetail, SplitList, SplitPage } from "@/components/ui/split";
import { Button } from "@/components/ui/button";
import { AgentGlyph, AgentMark, LiveDot } from "@/components/ui/identity";
import { AgentLookPicker } from "./agent-look-picker";
import { AgentTools } from "./agent-tools";
import { ConnectionPanel, PlatformMark, connectedLine } from "./connected";
import { useSearchParams } from "next/navigation";
import { StatusIcon, type TaskStatus } from "@/components/ui/status";
import { cn } from "@/lib/utils";
import { type } from "@/components/ui/page";
import {
  ruleText,
  useAgentActivity,
  useCreateAgent,
  useDeleteAgent,
  useUpdateAgent,
} from "@/hooks/api/use-agents";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useIsAdmin } from "@/hooks/api/use-workspace";
import type { ApiAgentActivity, ApiAgentStats, ApiAgentWork } from "@/lib/api/types";
import { duration } from "@/components/tasks/task-timeline";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Empty } from "@/components/ui/empty";

function when(iso: string) {
  const d = new Date(iso);
  if (isToday(d)) return format(d, "HH:mm");
  if (differenceInDays(new Date(), d) < 6) return format(d, "EEE");
  return format(d, "MMM d");
}

const STATUS: Record<ApiAgentWork["state"], TaskStatus> = {
  live: "doing",
  waiting: "doing",
  queued: "todo",
  done: "done",
  failed: "todo",
};

/** "posts our weekly update" -> name "Weekly", job "Posts our weekly update." */
function fromDescription(text: string) {
  const clean = text.trim().replace(/[“”"]/g, "");
  const filler = new Set([
    "a",
    "an",
    "the",
    "our",
    "my",
    "that",
    "which",
    "who",
    "to",
    "and",
    "for",
    "posts",
    "post",
    "writes",
    "write",
    "makes",
    "make",
    "sends",
    "send",
    "checks",
    "check",
    "does",
    "do",
  ]);
  const word =
    clean.split(/\s+/).find((w) => !filler.has(w.toLowerCase())) ?? "New";
  const name =
    (word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .replace(/[^\p{L}\p{N}-]/gu, "")
      .slice(0, 40) || "New";
  const job = `${clean.charAt(0).toUpperCase()}${clean.slice(1)}${/[.!?]$/.test(clean) ? "" : "."}`;
  return { name, job };
}

export function AgentsView() {
  const q = useAgentActivity();
  const agents = q.data?.agents ?? [];
  const rules = q.data?.rules ?? [];
  const admin = useIsAdmin();
  const create = useCreateAgent();
  // ?agent=<id> opens that agent (where "Connect an agent" lands you).
  const [selId, setSelId] = useState<string | null>(
    useSearchParams().get("agent"),
  );
  const [draft, setDraft] = useState("");
  const wide = useIsWide();
  const [sheet, setSheet] = useState(false);
  const current = agents.find((a) => a.id === selId) ?? agents[0];

  const add = () => {
    if (!draft.trim() || create.isPending) return;
    create.mutate(fromDescription(draft), {
      onSuccess: (a) => {
        setSelId(a.id);
        setDraft("");
        if (!wide) setSheet(true);
      },
    });
  };

  return (
    <SplitPage>
      <SplitList
        label="All agents"
        width={360}
        header={
          <motion.div variants={rise} initial="hidden" animate="show">
            <h1 className={type.title}>Agents</h1>
            <p className={cn(type.lead, "mt-1.5")}>
              AI teammates that take on tasks, show their work, and ask before
              anything important.
            </p>
          </motion.div>
        }
      >
        {q.isPending && <SkeletonRows count={5} lead="icon" lines={2} label="Loading agents" className="py-2" />}
        {q.error && <p className="py-6 text-faint">{q.error.message}</p>}
        {q.isSuccess && agents.length === 0 && !wide && (
          <Empty icon={AgentGlyph} title="No agents yet">
            {admin ? "Describe one below, like “writes our weekly update”, or connect one you already use." : "An admin can add agents. Once they're here, you can hand them tasks."}
          </Empty>
        )}

        <div className="-mx-2.5 flex flex-col gap-0.5">
          <AnimatePresence initial={false}>
            {agents.map((a) => {
              const sel = a.id === current?.id;
              const live = a.working && !a.paused;
              return (
                <motion.button
                  key={a.id}
                  layout
                  variants={rise}
                  initial="hidden"
                  animate="show"
                  onClick={() => {
                    setSelId(a.id);
                    if (!wide) setSheet(true);
                  }}
                  aria-current={sel}
                  className="relative flex w-full items-center gap-3 rounded-[10px] p-2.5 text-left transition-colors hover:bg-hover-soft"
                >
                  {sel && (
                    <motion.span
                      layoutId="agent-sel"
                      transition={springLayout}
                      className="absolute inset-0 rounded-[10px] bg-hover"
                    />
                  )}
                  <AgentMark
                    size={20}
                    muted={a.paused}
                    className="relative"
                    agent={a}
                  />
                  <span className="relative flex min-w-0 flex-1 flex-col">
                    <span
                      className={cn(
                        sel ? "font-semibold" : "font-medium",
                        a.paused ? "text-faint" : "text-ink",
                      )}
                    >
                      {a.name}
                      {a.kind === "external" && (
                        <PlatformMark
                          platform={a.platform}
                          size={14}
                          className="ml-1.5 inline-flex -translate-y-px align-middle"
                        />
                      )}
                    </span>
                    <span
                      className={cn(
                        "flex items-center gap-1.5 truncate text-[12px]",
                        live ? "text-accent-ink" : "text-faint",
                      )}
                    >
                      {live && <LiveDot />}
                      <span className="truncate">{a.now}</span>
                    </span>
                  </span>
                  {a.doneWeek > 0 && (
                    <span
                      className="relative tabular-nums text-[11px] text-ghost"
                      title={`${a.doneWeek} done this week`}
                    >
                      {a.doneWeek}
                    </span>
                  )}
                </motion.button>
              );
            })}
          </AnimatePresence>
        </div>

        {admin && (
          <Link
            href="/new/agent"
            className="group -mx-2.5 mt-1 flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left transition-colors hover:bg-hover-soft"
          >
            <span className="flex -space-x-1">
              {(["claude-code", "codex", "n8n"] as const).map((p) => (
                <PlatformMark
                  key={p}
                  platform={p}
                  size={18}
                  className="ring-2 ring-bg"
                />
              ))}
            </span>
            <span className="flex flex-col">
              <span className="text-[13px] font-medium text-ink-2 group-hover:text-ink">
                Connect an agent
              </span>
              <span className="text-[12px] text-faint">
                Like Claude Code, Codex, Cursor or an n8n workflow
              </span>
            </span>
          </Link>
        )}

        {admin && (
          <div className="mt-2 flex h-10 items-center gap-2.5">
            <Plus size={14} className="text-ghost" />
            <label htmlFor="new-agent" className="sr-only">
              Describe a new agent
            </label>
            <input
              id="new-agent"
              value={draft}
              disabled={create.isPending}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) =>
                e.key === "Enter" && !e.nativeEvent.isComposing && add()
              }
              placeholder="Describe a new agent, like “posts our weekly update”"
              className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none"
            />
          </div>
        )}
      </SplitList>

      {q.isSuccess && agents.length === 0 && wide && (
        <SplitDetail label="Agent details" resetKey="none">
          <Empty icon={AgentGlyph} title="No agents yet" size="page" className="h-full">
            {admin
              ? "Agents take on tasks, show their work and ask before anything important. Describe one on the left, or connect one you already use, like Claude or Cursor."
              : "Agents take on tasks, show their work and ask before anything important. An admin can add them."}
          </Empty>
        </SplitDetail>
      )}
      {current &&
        (wide ? (
          <SplitDetail label="Agent details" resetKey={current.id}>
            <AgentDetail
              key={current.id}
              agent={current}
              workspaceRules={rules}
              admin={admin}
              onDeleted={() => setSelId(null)}
            />
          </SplitDetail>
        ) : (
          <Sheet open={sheet} onOpenChange={setSheet} title={current.name}>
            <div className="px-5 pb-10 pt-2 sm:px-8">
              <div className="mb-2 flex justify-end">
                <CloseButton />
              </div>
              <AgentDetail
                key={current.id}
                agent={current}
                workspaceRules={rules}
                admin={admin}
                onDeleted={() => {
                  setSheet(false);
                  setSelId(null);
                }}
              />
            </div>
          </Sheet>
        ))}
    </SplitPage>
  );
}

function AgentDetail({
  agent: a,
  workspaceRules,
  admin,
  onDeleted,
}: {
  agent: ApiAgentActivity;
  workspaceRules: string[];
  admin: boolean;
  onDeleted: () => void;
}) {
  const update = useUpdateAgent();
  const [adding, setAdding] = useState(false);
  const [rule, setRule] = useState("");
  const live = a.working && !a.paused;
  // The workspace's rules apply to every agent and can't be removed here.
  const own = a.approval.filter((r) => !workspaceRules.includes(r));

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: { duration: 0.18, ease: easeOut },
      }}
      className="flex max-w-[600px] flex-col gap-7"
    >
      <div className="flex flex-wrap items-center gap-3.5">
        <AgentLookPicker
          id={a.id}
          name={a.name}
          look={{ color: a.color, icon: a.icon }}
          muted={a.paused}
          editable={admin}
          onChange={(l) => update.mutate({ id: a.id, ...l })}
        />
        <div className="min-w-[200px] flex-1">
          {admin ? (
            <NameField
              agent={a}
              onSave={(name) => update.mutate({ id: a.id, name })}
            />
          ) : (
            <h2 className={type.detail}>{a.name}</h2>
          )}
          <span
            className={cn(
              "inline-flex items-center gap-1.5 text-sm",
              live ? "text-accent-ink" : "text-faint",
            )}
          >
            {live && <LiveDot className="size-1.5" />}
            {a.paused ? "Paused · it won't start new work" : a.now}
          </span>
          {a.kind === "external" && (
            <span className="mt-1 flex items-center gap-1.5 text-[12px] text-faint">
              <PlatformMark platform={a.platform} size={14} />
              Connected · {connectedLine(a)}
            </span>
          )}
        </div>
        <Button
          variant={a.paused ? "accent" : "ghost"}
          onClick={() => update.mutate({ id: a.id, paused: !a.paused })}
        >
          {a.paused ? "Resume" : "Pause"}
        </Button>
      </div>

      <p className="-mt-2.5 text-muted">
        <span className="font-semibold text-ink">{a.doneWeek}</span> done this
        week · <span className="font-semibold text-ink">{a.waiting}</span>{" "}
        waiting on people
        {a.reviewed > 0 && (
          <>
            {" "}
            ·{" "}
            <span className="font-semibold text-ink">
              {a.approved} of {a.reviewed}
            </span>{" "}
            approved
          </>
        )}
      </p>

      <AgentStats stats={a.stats} />

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`job-${a.id}`} className="text-[12px] text-faint">
          Its job, in plain words
        </label>
        <TextareaAutosize
          id={`job-${a.id}`}
          defaultValue={a.job}
          readOnly={!admin}
          onBlur={(e) => {
            const job = e.target.value.trim();
            if (admin && job && job !== a.job) update.mutate({ id: a.id, job });
          }}
          className={cn(
            "-mx-2.5 resize-none rounded-md bg-transparent px-4 py-2 text-xs leading-relaxed text-body outline-none transition-colors placeholder:text-ghost",
            admin && "hover:bg-hover-soft focus:bg-hover-soft",
          )}
        />
        {!admin && (
          <span className="text-[12px] text-faint">
            Only admins can change an agent&apos;s name, look, job and rules.
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor={`how-${a.id}`} className="text-[12px] text-faint">
          How it works
        </label>
        <TextareaAutosize
          id={`how-${a.id}`}
          defaultValue={a.instructions}
          readOnly={!admin}
          minRows={2}
          maxLength={4000}
          placeholder={
            admin
              ? "Tone, format, what to always do. For example: Write in British English. Keep drafts under 300 words. End with clear next steps."
              : "No instructions yet."
          }
          onBlur={(e) => {
            const instructions = e.target.value.trim();
            if (admin && instructions !== a.instructions)
              update.mutate({ id: a.id, instructions });
          }}
          className={cn(
            "-mx-2.5 resize-none rounded-md bg-transparent px-4 py-2 text-xs leading-relaxed text-body outline-none transition-colors placeholder:text-ghost",
            admin && "hover:bg-hover-soft focus:bg-hover-soft",
          )}
        />
        <span className="text-[12px] text-faint">
          It follows these on every task. They never override the ask-first
          rules below.
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[12px] text-faint">
          {a.kind === "external" ? "Connection" : "Can use"}
        </span>
        {a.kind === "external" ? (
          <ConnectionPanel agent={a} admin={admin} />
        ) : (
          <AgentTools agentId={a.id} admin={admin} />
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span className="text-[12px] text-faint">
          Always asks a person before it
        </span>
        {workspaceRules.length === 0 && own.length === 0 && !admin && (
          <span className="text-[13px] text-faint">Nothing extra. It still never sends, posts or books anything without asking first.</span>
        )}
        {workspaceRules.map((k) => (
          <span key={k} className="flex items-center gap-2.5">
            <span aria-hidden className="size-1 rounded-full bg-disabled" />
            <span className="flex-1">{ruleText(k)}</span>
            <span className="text-[11px] text-ghost">Workspace rule</span>
          </span>
        ))}
        <AnimatePresence initial={false}>
          {own.map((k) => (
            <motion.span
              key={k}
              layout
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="group flex items-center gap-2.5"
            >
              <span aria-hidden className="size-1 rounded-full bg-disabled" />
              <span className="flex-1">{ruleText(k)}</span>
              {admin && (
                <button
                  type="button"
                  aria-label={`Remove rule: ${ruleText(k)}`}
                  onClick={() =>
                    update.mutate({
                      id: a.id,
                      approval: a.approval.filter((x) => x !== k),
                    })
                  }
                  className="inline-flex size-7 items-center justify-center rounded-md text-faint opacity-100 transition-opacity hover:bg-hover sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
                >
                  <X size={13} />
                </button>
              )}
            </motion.span>
          ))}
        </AnimatePresence>
        {admin && (
          <AnimatePresence mode="wait" initial={false}>
            {adding ? (
              <motion.input
                key="input"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                autoFocus
                aria-label="New rule"
                value={rule}
                maxLength={120}
                onChange={(e) => setRule(e.target.value)}
                onBlur={() => {
                  if (!rule.trim()) setAdding(false);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setAdding(false);
                  if (e.key === "Enter" && rule.trim()) {
                    update.mutate({
                      id: a.id,
                      approval: [...a.approval, rule.trim()],
                    });
                    setRule("");
                    setAdding(false);
                  }
                }}
                placeholder="e.g. Posting on social media, then Enter"
                className="h-8 bg-transparent pl-[25px] text-[13px] text-ink outline-none"
              />
            ) : (
              <motion.div
                key="btn"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                <Button
                  variant="quiet"
                  size="sm"
                  className="-ml-2"
                  onClick={() => setAdding(true)}
                >
                  + Add a rule
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>

      <div className="flex flex-col">
        <span className="mb-1.5 text-[12px] text-faint">Recent work</span>
        {a.recent.length === 0 ? (
          <Empty icon={ListChecks} title="No work yet" className="min-h-[150px]">
            Give it a task in a project, and what it finishes shows up here.
          </Empty>
        ) : (
          a.recent.map((r, i) => (
            <RecentLink
              key={r.taskId || `${r.title}-${i}`}
              work={r}
              className="-mx-2 grid min-h-[34px] items-center gap-3 rounded-[8px] px-2 transition-colors hover:bg-hover-soft"
              style={{ gridTemplateColumns: "14px minmax(0,1fr) auto 48px" }}
            >
              <StatusIcon status={STATUS[r.state]} size={12} />
              <span
                className={cn("truncate", r.state === "failed" && "text-faint")}
              >
                {r.title}
                {r.state === "failed" && " · stuck"}
                {r.state === "waiting" && (
                  <span className="text-faint"> · needs review</span>
                )}
              </span>
              <span className="whitespace-nowrap text-[12px] text-faint">
                {r.project}
              </span>
              <span className="text-right tabular-nums text-[11px] text-ghost">
                {when(r.when)}
              </span>
            </RecentLink>
          ))
        )}
      </div>

      {admin && <DeleteAgent agent={a} onDeleted={onDeleted} />}
    </motion.div>
  );
}

/** Removes the agent after a confirm. Open tasks go back to no one; finished work stays. */
function DeleteAgent({ agent: a, onDeleted }: { agent: ApiAgentActivity; onDeleted: () => void }) {
  const remove = useDeleteAgent();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex items-center justify-between gap-4 pt-2">
      <span className="text-[12px] text-faint">
        {a.kind === "external" ? "Deleting it also turns off its key and sign-in." : "Deleting it unassigns its open tasks."}
      </span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="quiet" size="sm" className="shrink-0 text-[#B42318] hover:text-[#B42318] dark:text-[#F97066] dark:hover:text-[#F97066]">
            Delete agent
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-[260px] p-3">
          <p className="mb-2.5 text-pretty">
            Delete {a.name}? Its open tasks will have no one on them. What it made and its comments stay. This can&apos;t be undone.
          </p>
          <Button
            variant="soft"
            size="sm"
            disabled={remove.isPending}
            className="w-full text-[#B42318] dark:text-[#F97066]"
            onClick={() =>
              remove.mutate(a.id, {
                onSuccess: () => {
                  setOpen(false);
                  onDeleted();
                },
              })
            }
          >
            {remove.isPending ? "Deleting…" : `Delete ${a.name}`}
          </Button>
        </PopoverContent>
      </Popover>
    </div>
  );
}

/** A piece of recent work: its project, the link a connected agent gave, or plain text. */
function RecentLink({
  work,
  children,
  className,
  style,
}: {
  work: ApiAgentWork;
  children: React.ReactNode;
  className: string;
  style: React.CSSProperties;
}) {
  if (work.projectId) {
    return (
      <Link href={`/p/${work.projectId}`} className={className} style={style}>
        {children}
      </Link>
    );
  }
  if (work.url) {
    return (
      <a
        href={work.url}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        style={style}
      >
        {children}
      </a>
    );
  }
  return (
    <div className={className} style={style}>
      {children}
    </div>
  );
}

/** The agent's name, edited in place. "agent" is added after it, so it isn't typed. */
function NameField({
  agent: a,
  onSave,
}: {
  agent: ApiAgentActivity;
  onSave: (name: string) => void;
}) {
  const [value, setValue] = useState(a.name);
  const [prev, setPrev] = useState(a.name);
  if (a.name !== prev) {
    // Saved elsewhere (or the server tidied it): show the new name.
    setPrev(a.name);
    setValue(a.name);
  }
  const save = () => {
    const name = value.trim();
    if (!name) return setValue(a.name);
    if (name !== a.name) onSave(name);
  };
  return (
    <span className={cn(type.detail, "-ml-1.5 flex min-w-0 items-baseline")}>
      <label htmlFor={`name-${a.id}`} className="sr-only">
        Agent name
      </label>
      {/* The hidden copy sizes the field to its text. */}
      <span className="relative inline-grid min-w-0 max-w-full">
        <span
          aria-hidden
          className="invisible col-start-1 row-start-1 whitespace-pre px-1.5"
        >
          {value || " "}
        </span>
        <input
          id={`name-${a.id}`}
          value={value}
          size={1}
          maxLength={40}
          onChange={(e) => setValue(e.target.value)}
          onBlur={save}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              setValue(a.name);
              requestAnimationFrame(() =>
                (e.target as HTMLInputElement).blur(),
              );
            }
          }}
          className="col-start-1 row-start-1 w-full min-w-0 rounded-[8px] bg-transparent px-1.5 outline-none transition-colors hover:bg-hover-soft focus:bg-hover-soft"
        />
      </span>
    </span>
  );
}

/**
 * How an agent has worked over the last 30 days, from its runs' timelines:
 * tasks finished, the usual time working and waiting on people, questions
 * asked, and approvals passed without changes.
 */
function AgentStats({ stats }: { stats?: ApiAgentStats }) {
  if (!stats || (!stats.finished && !stats.questions && !stats.reviewed)) return null;
  const items: [string, string][] = [
    ["Finished", String(stats.finished)],
    ["Usually works", stats.finished ? duration(stats.avgWorkingMs) : "–"],
    ["Waits on people", stats.finished ? duration(stats.avgWaitingMs) : "–"],
    ["Questions", String(stats.questions)],
  ];
  if (stats.reviewed) items.push(["Approved first time", `${Math.round((stats.firstTry / stats.reviewed) * 100)}%`]);
  return (
    <section className="-mt-1 flex flex-col gap-2">
      <span className="text-[12px] text-faint">Last 30 days</span>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-[repeat(auto-fit,minmax(92px,1fr))]">
        {items.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="text-[12px] text-faint">{label}</dt>
            <dd className="text-[15px] font-semibold tabular-nums tracking-[-0.01em] text-ink">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

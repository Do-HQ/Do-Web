"use client";

import { ProjectDot } from "@/components/ui/project-dot";
import { useProjectAccent } from "@/lib/project-colors";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, CheckCircle, X } from "@/components/ui/icons";
import { Empty } from "@/components/ui/empty";
import { useIsWide } from "@/hooks/use-media";
import { Sheet, CloseButton } from "@/components/ui/dialog";
import { useHotkeys } from "react-hotkeys-hook";
import type { Decision } from "@/lib/workspace-store";
import { useDecisions, useResolveDecision } from "@/hooks/api/use-decisions";
import { ActionPreview } from "@/components/needs/action-preview";

const NO_DECISIONS: Decision[] = [];
const NO_RESOLVED: Record<string, string> = {};
import type { DecisionKind } from "@/lib/types";
import { easeOut, rise, springLayout } from "@/lib/motion";
import { SplitDetail, SplitList, SplitPage } from "@/components/ui/split";
import { Button } from "@/components/ui/button";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import { type } from "@/components/ui/page";
import { SkeletonRows } from "@/components/ui/skeleton";

type Filter = "all" | DecisionKind;
const TABS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "approval", label: "Approvals" },
  { key: "access", label: "Access" },
  { key: "question", label: "Questions" },
  { key: "spend", label: "Spending" },
];
const KIND_LABEL: Record<DecisionKind, string> = {
  approval: "Approve",
  access: "Access",
  question: "Question",
  spend: "Spending",
};

export function NeedsView() {
  const { data, isPending, error } = useDecisions();
  const decisions = data?.decisions ?? NO_DECISIONS;
  const resolved = data?.resolved ?? NO_RESOLVED;
  const openCount = data?.openCount ?? 0;
  const resolveMut = useResolveDecision();
  const [filter, setFilter] = useState<Filter>("all");
  // ?d=<id> opens that decision (Home links an agent's question here to answer it).
  const params = useSearchParams();
  const [selId, setSelId] = useState<string | null>(() => params.get("d"));
  const wide = useIsWide();
  const [sheet, setSheet] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  const visible = decisions.filter(
    (d) => filter === "all" || d.kind === filter,
  );
  const current = decisions.find((d) => d.id === selId) ?? decisions[0];
  const countFor = (k: Filter) =>
    decisions.filter((d) => !resolved[d.id] && (k === "all" || d.kind === k))
      .length;

  /** approved -> continue; a note -> send back with changes; neither -> decline. */
  const decide = (
    d: Decision,
    result: string,
    approved = false,
    note?: string,
    args?: Record<string, unknown>,
  ) => {
    resolveMut.mutate({
      decision: d,
      answer: approved ? "approved" : note ? "changes" : "declined",
      note,
      label: result,
      args,
    });
    // Move on to the next open decision after the confirmation has a moment to land.
    const i = visible.findIndex((x) => x.id === d.id);
    const ordered = [...visible.slice(i + 1), ...visible.slice(0, i)];
    const next = ordered.find((x) => !resolved[x.id]);
    if (next) setTimeout(() => setSelId(next.id), 900);
  };

  const move = (dir: 1 | -1) => {
    const i = visible.findIndex((d) => d.id === selId);
    const n = visible[Math.min(visible.length - 1, Math.max(0, i + dir))];
    if (n) setSelId(n.id);
  };
  // Keep the selected row in view as J / K walk the list.
  useEffect(() => {
    if (!selId) return;
    listRef.current
      ?.querySelector(`[data-row="${CSS.escape(selId)}"]`)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selId]);
  useHotkeys("j", () => move(1), [visible, selId]);
  useHotkeys("k", () => move(-1), [visible, selId]);
  useHotkeys(
    "a",
    () => {
      // A tool action is approved by clicking, after looking at (and maybe changing) what goes out.
      if (!current || resolved[current.id] || current.action) return;
      if (current.yes) decide(current, current.yes.result, true);
      else if (current.options?.[0]) decide(current, current.options[0].result);
    },
    [current, resolved],
  );

  if (!current) {
    return (
      <main className="flex min-h-svh flex-col gap-1.5 px-4 pb-16 pt-6 sm:px-6 sm:pt-10 md:pl-10 md:pr-14 ">
        <h1 className="text-[18px] font-semibold leading-[1.15] tracking-[-0.025em] sm:text-[18px]">
          Needs you
        </h1>
        {isPending ? (
          <SkeletonRows count={5} lead="icon" lines={2} label="Loading decisions" className="mt-4 max-w-[560px]" />
        ) : error ? (
          <p className="mt-1.5 text-xs font-medium text-muted">{error.message}</p>
        ) : (
          <Empty icon={CheckCircle} title="Nothing needs you" size="page" className="mt-6 flex-1">
            When an agent needs a decision, like approving an email before it goes out, it waits for you here.
          </Empty>
        )}
      </main>
    );
  }

  return (
    <SplitPage>
      <SplitList
        label="Decisions"
        width={400}
        scrollRef={listRef}
        header={
          <>
            <motion.div variants={rise} initial="hidden" animate="show">
              <h1 className="text-[18px] font-semibold tracking-[-0.025em]">
                Needs you
              </h1>
              <p className="mt-1.5 text-muted text-xs font-medium">
                Only decisions a person has to make. Agents handle the rest.
              </p>
            </motion.div>

            <div
              role="tablist"
              aria-label="Filter"
              className="-ml-2.5 flex flex-wrap gap-0.5"
            >
              {TABS.map((t) => {
                const on = t.key === filter;
                return (
                  <button
                    key={t.key}
                    role="tab"
                    aria-selected={on}
                    onClick={() => setFilter(t.key)}
                    className={cn(
                      "relative h-7 rounded-[7px] px-2.5 text-[13px] font-medium transition-colors",
                      on ? "text-ink" : "text-muted hover:text-ink-2",
                    )}
                  >
                    {on && (
                      <motion.span
                        layoutId="needs-tab"
                        transition={springLayout}
                        className="absolute inset-0 rounded-[7px] bg-selected"
                      />
                    )}
                    <span className="relative">
                      {t.label}
                      <span className="ml-1.5 tabular-nums text-[11px] text-ghost">
                        {countFor(t.key)}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        }
      >
        <div className="-mx-2.5 flex flex-col gap-0.5">
          <AnimatePresence initial={false} mode="popLayout">
            {visible.map((d) => {
              const sel = d.id === selId;
              const done = !!resolved[d.id];
              return (
                <motion.button
                  key={d.id}
                  data-row={d.id}
                  layout
                  variants={rise}
                  initial="hidden"
                  animate="show"
                  exit="exit"
                  transition={springLayout}
                  onClick={() => {
                    setSelId(d.id);
                    if (!wide) setSheet(true);
                  }}
                  aria-current={sel}
                  className="relative flex w-full scroll-my-12 gap-3 rounded-[10px] p-2.5 text-left transition-colors hover:bg-hover-soft"
                >
                  {sel && (
                    <motion.span
                      layoutId="needs-sel"
                      transition={springLayout}
                      className="absolute inset-0 rounded-[10px] bg-hover"
                    />
                  )}
                  <span className="relative mt-px inline-flex size-5 shrink-0 items-center justify-center">
                    {d.from.kind === "agent" ? (
                      <AgentMark size={18} muted={done} agent={d.from} />
                    ) : (
                      <PersonAvatar user={{ name: d.from.name }} size={20} />
                    )}
                  </span>
                  <span className="relative flex min-w-0 flex-1 flex-col gap-0.5">
                    <span
                      className={cn(
                        "truncate transition-colors",
                        done ? "text-ghost line-through" : "text-ink",
                        sel ? "font-semibold" : "font-medium",
                      )}
                    >
                      {d.title}
                    </span>
                    <span className="flex items-center gap-1.5 truncate text-[12px] text-faint">
                      <ProjectDot projectId={d.projectId} />
                      {d.from.name.replace(" K", "")} · {d.project}
                    </span>
                  </span>
                  <span className="relative flex shrink-0 flex-col items-end gap-0.5">
                    <span className="tabular-nums text-[11px] text-ghost">
                      {d.time}
                    </span>
                    <span
                      className={cn(
                        "text-[11px]",
                        done ? "text-success-ink" : "text-faint",
                      )}
                    >
                      {done ? "Done" : KIND_LABEL[d.kind]}
                    </span>
                  </span>
                </motion.button>
              );
            })}
          </AnimatePresence>
          {visible.length === 0 && (
            <p className="px-2.5 py-6 text-faint">Nothing here. Nice.</p>
          )}
        </div>

        <p className="mt-4 text-[12px] text-ghost">
          Press <Kbd className="text-ink-2">A</Kbd> to accept,{" "}
          <Kbd className="text-ink-2">J</Kbd> /{" "}
          <Kbd className="text-ink-2">K</Kbd> to move
          {openCount === 0 && " · all caught up"}
        </p>
      </SplitList>

      {wide ? (
        <SplitDetail label="Details" resetKey={current.id}>
          <DecisionDetail
            key={current.id}
            d={current}
            result={resolved[current.id]}
            onDecide={decide}
          />
        </SplitDetail>
      ) : (
        <Sheet open={sheet} onOpenChange={setSheet} title={current.title}>
          <div className="px-5 pb-10 pt-2 sm:px-8">
            <div className="mb-2 flex justify-end">
              <CloseButton />
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <DecisionDetail
                key={current.id}
                d={current}
                result={resolved[current.id]}
                onDecide={decide}
              />
            </AnimatePresence>
          </div>
        </Sheet>
      )}
    </SplitPage>
  );
}

function DecisionDetail({
  d,
  result,
  onDecide,
}: {
  d: Decision;
  result?: string;
  onDecide: (
    d: Decision,
    result: string,
    approved?: boolean,
    note?: string,
    args?: Record<string, unknown>,
  ) => void;
}) {
  const [reply, setReply] = useState("");
  // A person's changes to a tool action (the email's text), sent with Approve.
  const [edits, setEdits] = useState<Record<string, unknown>>({});
  const accent = useProjectAccent(d.projectId);
  return (
    <motion.div
      style={accent}
      initial={{ opacity: 0, y: 4 }}
      animate={{
        opacity: 1,
        y: 0,
        transition: { duration: 0.18, ease: easeOut },
      }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      className="flex max-w-[600px] flex-col gap-6"
    >
      <div className="flex flex-col gap-2">
        <span className="inline-flex items-center gap-1.5 text-[12px] text-faint">
          <ProjectDot projectId={d.projectId} />
          {d.project} · {d.task}
        </span>
        <h2 className={type.detail}>{d.title}</h2>
        <p className="text-[15px] leading-relaxed text-ink-2">{d.why}</p>
      </div>

      {d.action && <ActionPreview key={d.id} action={d.action} onEdit={setEdits} readOnly={!!result} />}

      {d.preview && (
        <div className="flex flex-col gap-2">
          <span className="text-[12px] text-faint">{d.preview.label}</span>
          <span className="text-[15px] font-semibold">{d.preview.title}</span>
          <span className="whitespace-pre-line text-[15px] leading-relaxed text-ink-2">
            {d.preview.body}
          </span>
        </div>
      )}

      {d.access && (
        <div className="flex flex-col gap-2.5">
          <span className="text-[12px] text-faint">
            {d.access.tool} · {d.access.scope}
          </span>
          {d.access.can.map((c) => (
            <span key={c} className="flex items-center gap-2.5">
              <Check size={14} weight="bold" className="text-success-ink" />
              {c}
            </span>
          ))}
          {d.access.cannot.map((c) => (
            <span key={c} className="flex items-center gap-2.5 text-faint">
              <X size={14} />
              Can&apos;t {c.charAt(0).toLowerCase() + c.slice(1)}
            </span>
          ))}
          <span className="mt-0.5 text-[12px] text-faint">
            Access ends by itself when the project is done.
          </span>
        </div>
      )}

      {d.spend && (
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="text-[20px] font-semibold tracking-[-0.02em]">
            [PRICE]
          </span>
          <span className="text-muted">
            {d.spend.terms} · {d.spend.what.toLowerCase()}
          </span>
        </div>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {result ? (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2.5 text-success-ink"
          >
            <Check size={16} weight="bold" />
            <span className="flex-1 font-medium">{result}</span>
          </motion.div>
        ) : (
          <motion.div
            key="open"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, y: -4 }}
            className="flex flex-col gap-2"
          >
            {d.options ? (
              <div className="-mx-2.5 flex flex-col">
                {d.options.map((o) => (
                  <button
                    key={o.label}
                    type="button"
                    onClick={() => onDecide(d, o.result)}
                    className="group flex items-start gap-3 rounded-[10px] px-2.5 py-3 text-left transition-colors hover:bg-hover active:scale-[0.99]"
                  >
                    <span className="mt-0.5 size-4 shrink-0 rounded-full border-[1.5px] border-disabled transition-colors group-hover:border-accent" />
                    <span className="flex flex-col gap-0.5">
                      <span className="font-semibold">{o.label}</span>
                      <span className="text-muted">{o.note}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5">
                {d.yes && (
                  <Button
                    variant="accent"
                    size="lg"
                    onClick={() => onDecide(d, d.yes!.result, true, undefined, d.action ? edits : undefined)}
                  >
                    {d.yes.label}
                  </Button>
                )}
                {d.no && (
                  <Button
                    variant="ghost"
                    size="lg"
                    onClick={() => onDecide(d, d.no!.result)}
                  >
                    {d.no.label}
                  </Button>
                )}
              </div>
            )}
            <label htmlFor={`reply-${d.id}`} className="sr-only">
              Reply in your own words
            </label>
            <input
              id={`reply-${d.id}`}
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && reply.trim()) {
                  onDecide(
                    d,
                    d.kind === "question"
                      ? `Answered: “${reply.trim()}”. ${d.from.name} will carry on.`
                      : `Sent back: “${reply.trim()}”. ${d.from.name} will revise it.`,
                    false,
                    reply.trim(),
                  );
                  setReply("");
                }
              }}
              placeholder={`${d.replyHint} then Enter`}
              className="h-9 bg-transparent px-0 text-ink outline-none"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {!result && <p className="mt-2 flex items-start gap-2 text-faint">{d.rule}</p>}
      {d.taskId && (
        <Link
          href={`/p/${d.projectId}?task=${d.taskId}`}
          className="-ml-2 inline-flex h-8 items-center gap-1.5 self-start rounded-md px-2 text-muted transition-colors hover:bg-hover hover:text-ink"
        >
          Open in {d.project}
        </Link>
      )}
    </motion.div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { format, isToday } from "date-fns";
import { useTaskDetail } from "@/hooks/api/use-task-detail";
import type { ApiRunSpan, ApiTimelineEvent } from "@/lib/api/types";
import { AgentMark, LiveDot } from "@/components/ui/identity";
import { easeOut } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** "45s", "4m 12s", "3h 5m", "2d 4h": the two biggest units. */
export function duration(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${m}m ${s % 60}s` : `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h}h ${m % 60}m` : `${h}h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d}d ${h % 24}h` : `${d}d`;
}

/** One line on how a run went: time working, time waiting on people, questions. */
function spanLine(r: ApiRunSpan, now: number) {
  // A run still going counts up from when it started, not from when the page loaded.
  const total = r.finishedAt ? r.workingMs + r.waitingMs : now - new Date(r.startedAt).getTime();
  const parts = [r.finishedAt ? `Took ${duration(total)}` : `Working for ${duration(total)}`];
  if (r.waitingMs >= 1000) parts.push(`${duration(r.waitingMs)} of it waiting on people`);
  if (r.questions) parts.push(`${r.questions} ${r.questions === 1 ? "question" : "questions"}`);
  return parts.join(" · ");
}

function eventText(e: ApiTimelineEvent): React.ReactNode {
  switch (e.kind) {
    case "started":
      return `${e.agent.name} started`;
    case "progress":
      return e.text;
    case "step":
      return <>Step: {e.text}</>;
    case "asked":
      return <>Asked “{e.text}”</>;
    case "answered": {
      const who = e.by ?? "Someone";
      if (e.text === "approved") return `${who} approved`;
      if (e.text === "declined") return `${who} declined`;
      return (
        <>
          {who} answered “{e.text}”
        </>
      );
    }
    case "output":
      return <>Handed in “{e.text}”</>;
    case "done":
      return e.text ? <>Finished: {e.text}</> : "Finished";
    case "failed":
      return e.text ? <>Got stuck: {e.text}</> : "Got stuck";
    case "pushed":
    case "pr_opened":
    case "pr_merged":
    case "pr_closed":
    case "dispatched":
      return e.text;
  }
}

/** Moments that matter more get the ink colour; progress lines stay quiet. */
const LOUD = new Set(["started", "asked", "answered", "output", "done", "failed", "pr_opened", "pr_merged", "pr_closed", "dispatched"]);
const SHOWN = 6;

/**
 * What happened on a task's agent runs, in order: who started, what they
 * worked through, what they asked and who answered, what they handed in.
 * The summary splits the time into working and waiting on people.
 */
export function TaskTimeline({ taskId }: { taskId: string }) {
  const { data } = useTaskDetail(taskId);
  const [all, setAll] = useState(false);
  const events = data?.timeline.events ?? [];
  const runs = data?.timeline.runs ?? [];
  const latest = runs[runs.length - 1];
  const live = !!latest && !latest.finishedAt && latest.status !== "canceled";
  const now = useNow(live);
  if (!events.length) return null;
  const hidden = all ? 0 : Math.max(0, events.length - SHOWN);
  const shown = events.slice(hidden);
  const time = (at: string) => {
    const d = new Date(at);
    return isToday(d) ? format(d, "HH:mm") : format(d, "d MMM, HH:mm");
  };

  return (
    <div className="flex flex-col">
      <div className="mb-2.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <h3 className="text-[13px] font-semibold text-muted">Timeline</h3>
        {latest && (
          <span className={cn("inline-flex items-center gap-1.5 text-[12px] tabular-nums", live ? "text-accent-ink" : "text-faint")}>
            {live && <LiveDot className="size-1.5" />}
            {spanLine(latest, now)}
          </span>
        )}
      </div>
      {hidden > 0 && (
        <button
          type="button"
          onClick={() => setAll(true)}
          className="-mx-1.5 mb-1 self-start rounded-md px-1.5 py-0.5 text-[12px] text-muted transition-colors hover:bg-hover hover:text-ink"
        >
          Show {hidden} earlier
        </button>
      )}
      <ol className="flex flex-col">
        <AnimatePresence initial={false}>
          {shown.map((e, i) => {
            const loud = LOUD.has(e.kind);
            return (
              <motion.li
                key={`${e.at}-${e.kind}-${hidden + i}`}
                layout="position"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: easeOut } }}
                className="grid grid-cols-[16px_minmax(0,1fr)_auto] items-start gap-x-3.5"
              >
                <span className="flex h-full flex-col items-center pt-[5px]">
                  {e.kind === "started" ? (
                    <AgentMark size={14} agent={e.agent} className="-mt-[2px]" />
                  ) : (
                    <span
                      className={cn(
                        "size-[7px] shrink-0 rounded-full",
                        e.kind === "failed" ? "bg-[#F04438]" : e.kind === "done" ? "bg-[#12B76A]" : loud ? "bg-ink-2" : "bg-disabled",
                      )}
                    />
                  )}
                  {i < shown.length - 1 && <span className="my-1 min-h-2.5 w-px flex-1 bg-rule" />}
                </span>
                <span className={cn("min-w-0 pb-3 text-[13px] leading-[18px]", loud ? "text-ink" : "text-muted")}>{eventText(e)}</span>
                <span className="pt-px text-[11px] tabular-nums text-ghost">{time(e.at)}</span>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>
    </div>
  );
}

/** The time now, ticking each second while `on`. */
function useNow(on: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [on]);
  return now;
}

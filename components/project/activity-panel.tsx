"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { format, isSameDay, isToday, isYesterday, parseISO } from "date-fns";
import { activityService } from "@/services";
import type { ApiActivity } from "@/lib/api/types";
import { qk } from "@/lib/query-client";
import { useProject } from "@/lib/project-store";
import { rise } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { Mentions } from "@/lib/mentions";
import { ClockCounterClockwise } from "@/components/ui/icons";
import { BLOCK_MENU } from "@/components/blocks/registry";

const PAGE = 50;

/** A project's activity, newest first, a page at a time. Live updates refetch it. */
export function useActivity(projectId: string) {
  return useInfiniteQuery({
    queryKey: qk.activity(projectId),
    queryFn: ({ pageParam }) => activityService.list(projectId, pageParam || undefined),
    initialPageParam: "",
    getNextPageParam: (last) => (last.length >= PAGE ? last[last.length - 1]!.at : undefined),
    enabled: !!projectId,
  });
}

type Filter = "all" | "people" | "agents";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "people", label: "People" },
  { id: "agents", label: "Agents" },
];

/**
 * Everything that happened on the project, by day: tasks added, moved and
 * finished, comments and chat, work handed in, agents starting and asking,
 * decisions made, files and blocks added. Each line says who and when, and
 * opens the task it's about.
 */
export function ActivityBody() {
  const projectId = useProject((s) => s.projectId);
  const q = useActivity(projectId);
  const [filter, setFilter] = useState<Filter>("all");
  const all = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);
  const list = useMemo(
    () => all.filter((a) => filter === "all" || (filter === "agents" ? a.actor.kind === "agent" : a.actor.kind === "person")),
    [all, filter],
  );
  const days = useMemo(() => {
    const out: { day: Date; items: ApiActivity[] }[] = [];
    for (const a of list) {
      const at = parseISO(a.at);
      const last = out[out.length - 1];
      if (last && isSameDay(last.day, at)) last.items.push(a);
      else out.push({ day: at, items: [a] });
    }
    return out;
  }, [list]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 gap-1 px-4 pb-2">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            onClick={() => setFilter(f.id)}
            className={cn(
              "h-7 rounded-full px-2.5 text-[12px] transition-colors",
              filter === f.id ? "bg-selected font-medium text-ink" : "text-muted hover:bg-hover hover:text-ink",
            )}
          >
            {f.label}
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        {q.isPending && (
          <Loading label="Loading activity" className="flex flex-col gap-4 pt-2">
            {Array.from({ length: 7 }, (_, i) => (
              <div key={i} className="flex items-start gap-2.5">
                <Skeleton className="size-[22px] shrink-0 rounded-full" />
                <div className="flex flex-1 flex-col gap-1.5 pt-0.5">
                  <Skeleton className="h-3" style={{ width: `${[72, 58, 80, 46, 66, 54, 70][i]}%` }} />
                  <Skeleton className="h-2.5 w-12" />
                </div>
              </div>
            ))}
          </Loading>
        )}
        {q.isError && <p className="pt-4 text-[13px] text-muted">{q.error.message}</p>}
        {q.isSuccess && list.length === 0 && (
          <div className="flex items-start gap-2.5 pt-4">
            <span className="flex h-[19px] w-[22px] shrink-0 items-center justify-center text-faint">
              <ClockCounterClockwise size={15} />
            </span>
            <p className="text-pretty text-[13px] leading-[1.45] text-muted">
              <span className="font-medium text-ink">{filter === "all" ? "Nothing yet." : filter === "agents" ? "No agent activity yet." : "No one's done anything yet."}</span> Every change to the project shows up here: tasks added, moved and finished, comments, work handed in, and who did it.
            </p>
          </div>
        )}
        {days.map((d) => (
          <section key={d.day.toISOString()} aria-label={dayLabel(d.day)}>
            <h3 className="sticky top-0 z-[1] -mx-4 bg-bg/90 px-4 pb-1.5 pt-3 text-[12px] font-medium text-muted backdrop-blur-sm">{dayLabel(d.day)}</h3>
            <ol className="flex flex-col">
              <AnimatePresence initial={false}>
                {d.items.map((a) => (
                  <Line key={a.id} a={a} />
                ))}
              </AnimatePresence>
            </ol>
          </section>
        ))}
        {q.hasNextPage && (
          <button
            type="button"
            onClick={() => q.fetchNextPage()}
            disabled={q.isFetchingNextPage}
            className="-ml-2 mt-2 flex h-8 items-center rounded-full px-2 text-[12px] text-muted transition-colors hover:bg-hover hover:text-ink disabled:opacity-60"
          >
            {q.isFetchingNextPage ? "Loading…" : "Show earlier"}
          </button>
        )}
      </div>
    </div>
  );
}

function dayLabel(d: Date) {
  if (isToday(d)) return "Today";
  if (isYesterday(d)) return "Yesterday";
  return format(d, d.getFullYear() === new Date().getFullYear() ? "EEEE, MMM d" : "EEEE, MMM d, yyyy");
}

function Line({ a }: { a: ApiActivity }) {
  const openTask = useProject((s) => s.openTask);
  const setUi = useProject((s) => s.setUi);
  const setAnchor = useProject((s) => s.setAnchor);
  const at = parseISO(a.at);
  const name = a.actor.kind === "none" ? "" : a.actor.name || "Someone";
  const task =
    a.taskKey || a.taskTitle ? (
      a.taskId && a.kind !== "task_deleted" ? (
        // Inline, not a <button>: a button wraps as its own centred box, so a long title broke the line's alignment.
        <span
          role="button"
          tabIndex={0}
          onClick={() => openTask(a.taskId)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              openTask(a.taskId);
            }
          }}
          className="cursor-pointer rounded-[5px] font-medium text-ink decoration-rule underline-offset-[3px] outline-offset-2 hover:underline"
        >
          <span className="tabular-nums text-faint">{a.taskKey}</span> {a.taskTitle}
        </span>
      ) : (
        <span className="font-medium text-muted line-through decoration-faint">
          <span className="tabular-nums">{a.taskKey}</span> {a.taskTitle}
        </span>
      )
    ) : null;
  const quote = a.kind === "chat" || a.kind === "comment" || a.kind === "agent_asked" || a.kind === "agent_failed" ? a.detail : "";
  return (
    <motion.li variants={rise} initial="hidden" animate="show" className="flex items-start gap-2.5 py-[7px]">
      {/* One fixed column for faces, so every sentence starts at the same place. */}
      <span className="flex h-[19px] w-[22px] shrink-0 items-center justify-center">
        {a.actor.kind === "agent" ? (
          <AgentMark size={20} agent={{ name: a.actor.name ?? "" }} />
        ) : a.actor.kind === "person" ? (
          <PersonAvatar user={{ id: a.actor.id, name: a.actor.name ?? "", avatarVersion: a.actor.avatarVersion }} size={22} />
        ) : (
          <span className="size-1.5 rounded-full bg-disabled" />
        )}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-pretty text-[13px] leading-[1.45] text-ink-2 [overflow-wrap:anywhere]">
          {sentence(a, name, task)}
          <time dateTime={a.at} title={format(at, "EEEE, MMMM d, yyyy 'at' h:mm a")} className="ml-1.5 whitespace-nowrap text-[11px] tabular-nums text-faint">
            {format(at, "h:mm a")}
          </time>
        </p>
        {quote && (
          <button
            type="button"
            onClick={() => {
              if (a.kind === "chat") {
                setUi({ chatOpen: true, panel: "chat" });
                setAnchor({ kind: "message", id: a.id });
              } else if (a.taskId) {
                openTask(a.taskId);
                if (a.kind === "comment") setAnchor({ kind: "comment", id: a.id });
              }
            }}
            className="block w-full rounded-[8px] bg-hover-soft px-2.5 py-1.5 text-left text-[12.5px] leading-[1.45] text-muted transition-colors hover:bg-hover"
          >
            <span className="line-clamp-2 [overflow-wrap:anywhere]">
              <Mentions text={quote} />
            </span>
          </button>
        )}
      </div>
    </motion.li>
  );
}

const PRIORITY = ["no priority", "low", "medium", "high", "urgent"];
const PROJECT_STATUS: Record<string, string> = { "on-track": "on track", "at-risk": "at risk", "off-track": "off track", paused: "paused", done: "done" };

function day(iso?: string) {
  if (!iso) return "";
  const d = parseISO(iso);
  return format(d, d.getFullYear() === new Date().getFullYear() ? "MMM d" : "MMM d, yyyy");
}

/** "Ada moved SQ-12 Draft the agenda to In review." Who did it comes first; with no one known, the thing does. */
function sentence(a: ApiActivity, who: string, task: ReactNode): ReactNode {
  const d = a.detail ?? "";
  const W = who ? <span className="font-semibold text-ink">{who}</span> : null;
  const q = (s: string) => <span className="text-ink">“{s}”</span>;
  // Without a known actor: "SQ-12 Draft the agenda was added."
  if (!who) {
    switch (a.kind) {
      case "project_created":
        return "The project was created.";
      case "task_created":
        return <>{task} was added.</>;
      case "task_done":
        return <>{task} was finished.</>;
      default:
        return <>{task ?? "The project"} changed.</>;
    }
  }
  switch (a.kind) {
    case "project_created":
      return <>{W} created the project.</>;
    case "project_renamed":
      return <>{W} renamed the project{d && <> (it was {q(d)})</>}.</>;
    case "project_summary":
      return <>{W} updated the project summary.</>;
    case "project_status":
      return <>{W} marked the project {PROJECT_STATUS[d] ?? d}.</>;
    case "project_due":
      return d ? <>{W} set the project deadline to {day(d)}.</> : <>{W} removed the project deadline.</>;
    case "project_archived":
      return <>{W} archived the project.</>;
    case "project_restored":
      return <>{W} restored the project.</>;
    case "project_statuses":
      return <>{W} changed the task statuses.</>;
    case "task_created":
      return <>{W} added {task}.</>;
    case "task_deleted":
      return <>{W} deleted {task}.</>;
    case "task_renamed":
      return <>{W} renamed {task}{d && <> (it was {q(d)})</>}.</>;
    case "task_status":
      return <>{W} moved {task} to {d}.</>;
    case "task_done":
      return <>{W} finished {task}.</>;
    case "task_reopened":
      return <>{W} reopened {task}{d && <> in {d}</>}.</>;
    case "task_assigned":
      return <>{W} gave {task} to {d === who ? "themself" : d || "someone"}.</>;
    case "task_unassigned":
      return <>{W} took {d || "its owner"} off {task}.</>;
    case "task_priority":
      return Number(d) > 0 ? <>{W} made {task} {PRIORITY[Number(d)]} priority.</> : <>{W} cleared the priority on {task}.</>;
    case "task_due":
      return d ? <>{W} set {task} due {day(d)}.</> : <>{W} removed the due date on {task}.</>;
    case "task_start":
      return d ? <>{W} set {task} to start {day(d)}.</> : <>{W} removed the start date on {task}.</>;
    case "task_section":
      return d ? <>{W} put {task} in {d}.</> : <>{W} took {task} out of its section.</>;
    case "block_added": {
      const name = BLOCK_MENU.find((b) => b.type === d)?.name.toLowerCase() ?? "new";
      return <>{W} added {/^[aeiou]/.test(name) ? "an" : "a"} {name} block.</>;
    }
    case "block_removed":
      return <>{W} removed a block.</>;
    case "file_added":
      return <>{W} added {d ? q(d) : "a file"}.</>;
    case "file_removed":
      return <>{W} removed {d ? q(d) : "a file"}.</>;
    case "file_restored":
      return <>{W} brought back {d ? q(d) : "a file"}.</>;
    case "guest_added":
      return <>{W} shared the project with {d || "a guest"}.</>;
    case "guest_removed":
      return <>{W} stopped sharing the project with {d || "a guest"}.</>;
    case "repo_linked":
      return <>{W} linked {d || "a repository"}.</>;
    case "repo_unlinked":
      return <>{W} unlinked the repository.</>;
    case "chat":
      return <>{W} wrote in chat.</>;
    case "comment":
      return <>{W} commented on {task}.</>;
    case "work":
      return a.actor.kind === "agent" ? <>{W} handed in {q(d)} on {task}.</> : <>{W} added {q(d)} to {task}.</>;
    case "work_updated":
      return <>{W} updated {q(d)} on {task}.</>;
    case "agent_started":
      return <>{W} started on {task}.</>;
    case "agent_done":
      return <>{W} finished working on {task}.</>;
    case "agent_failed":
      return <>{W} got stuck on {task}.</>;
    case "agent_asked":
      return <>{W} asked about {task}.</>;
    case "decided_approved":
      return <>{W} approved {q(d)}{task && <> on {task}</>}.</>;
    case "decided_changes":
      return <>{W} answered {q(d)}{task && <> on {task}</>}.</>;
    case "decided_declined":
      return <>{W} declined {q(d)}{task && <> on {task}</>}.</>;
    default:
      return <>{W} made a change{task && <> to {task}</>}.</>;
  }
}

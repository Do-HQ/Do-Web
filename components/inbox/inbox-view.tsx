"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useHotkeys } from "react-hotkeys-hook";
import { differenceInMinutes, format, isToday, differenceInDays, parseISO } from "date-fns";
import { Archive, CheckCircle, Clock, Envelope, EnvelopeOpen, Lightning, Tray } from "@/components/ui/icons";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { ProjectDot } from "@/components/ui/project-dot";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tip } from "@/components/ui/tooltip";
import { type } from "@/components/ui/page";
import { useInbox, useUpdateInbox } from "@/hooks/api/use-inbox";
import type { ApiNotification } from "@/lib/api/types";
import { rise, springLayout } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Empty } from "@/components/ui/empty";

type Filter = "unread" | "all";

export const VERB: Record<ApiNotification["kind"], string> = {
  assigned: "assigned you",
  mentioned: "mentioned you in",
  commented: "commented on",
  completed: "finished",
  replied: "replied to you in",
  due_soon: "is due soon",
  overdue: "is overdue",
  due_today: "is due today",
  urgent: "raised the priority of",
  stalled: "is high priority and hasn't started",
};

/** Reminders come from Squircle itself: the task leads, then "is due soon", "is due today", "is overdue" or "hasn't started". */
export const isReminder = (n: ApiNotification) => n.kind === "due_soon" || n.kind === "overdue" || n.kind === "due_today" || n.kind === "stalled";

/** Who or what a notification is from: their face, or a clock for a reminder. */
export function NotificationFace({ n, size = 24 }: { n: ApiNotification; size?: number }) {
  if (isReminder(n))
    return (
      <span
        className={cn("inline-flex items-center justify-center rounded-full", n.kind === "overdue" ? "bg-[color-mix(in_oklab,var(--warn-ink)_14%,transparent)] text-warn-ink" : "bg-accent-soft text-accent-ink")}
        style={{ width: size, height: size }}
      >
        {n.kind === "stalled" ? <Lightning size={Math.round(size * 0.6)} /> : <Clock size={Math.round(size * 0.6)} />}
      </span>
    );
  if (n.actor.kind === "agent") return <AgentMark size={size - 2} agent={{ id: n.actor.id, name: n.actor.name }} />;
  return <PersonAvatar user={{ id: n.actor.id, name: n.actor.name || "Someone", avatarVersion: n.actor.avatarVersion }} size={size} />;
}

/** The line itself: "Ada assigned you SQ-4 Book venue", or "SQ-4 Book venue is due soon". */
export function NotificationLine({ n, unread }: { n: ApiNotification; unread: boolean }) {
  const target = n.taskKey ? `${n.taskKey} ${n.task ?? ""}` : n.project;
  if (isReminder(n))
    return (
      <>
        <span className={cn(unread ? "font-semibold" : "font-medium")}>{target}</span> <span className={n.kind === "overdue" ? "text-warn-ink" : undefined}>{VERB[n.kind]}</span>
      </>
    );
  return (
    <>
      <span className={cn(unread ? "font-semibold" : "font-medium")}>{n.actor.name || "Someone"}</span> {VERB[n.kind]} <span className={cn(unread && "font-medium")}>{target}</span>
    </>
  );
}

export function when(iso: string) {
  const d = parseISO(iso);
  const mins = differenceInMinutes(new Date(), d);
  if (mins < 1) return "now";
  if (mins < 60) return `${mins}m`;
  if (isToday(d)) return format(d, "HH:mm");
  if (differenceInDays(new Date(), d) < 6) return format(d, "EEE");
  return format(d, "MMM d");
}

/** Where a notification leads: the task, and the exact comment or chat message when it's about one. */
export const href = (n: ApiNotification) => {
  const q = new URLSearchParams();
  if (n.taskId) q.set("task", n.taskId);
  if (n.messageId) q.set(n.taskId ? "comment" : "message", n.messageId);
  const s = q.toString();
  return `/p/${n.projectId}${s ? `?${s}` : ""}`;
};

export function InboxView() {
  const { data, isPending, error } = useInbox();
  const update = useUpdateInbox();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("unread");
  const [selId, setSelId] = useState<string | null>(null);

  const items = data?.items ?? [];
  const unread = data?.unread ?? 0;
  const visible = filter === "unread" ? items.filter((n) => !n.readAt) : items;
  const sel = visible.find((n) => n.id === selId) ?? null;

  const open = (n: ApiNotification) => {
    if (!n.readAt) update.mutate({ ids: [n.id], read: true });
    router.push(href(n));
  };
  const toggleRead = (n: ApiNotification) => update.mutate({ ids: [n.id], read: !n.readAt });
  const archive = (n: ApiNotification) => {
    // Keep the keyboard on the next item.
    const i = visible.findIndex((x) => x.id === n.id);
    setSelId(visible[i + 1]?.id ?? visible[i - 1]?.id ?? null);
    update.mutate({ ids: [n.id], archived: true });
  };
  const move = (dir: 1 | -1) => {
    const i = visible.findIndex((n) => n.id === selId);
    const next = visible[i === -1 ? 0 : Math.min(visible.length - 1, Math.max(0, i + dir))];
    if (next) setSelId(next.id);
  };
  useHotkeys("j, down", () => move(1), [visible, selId]);
  useHotkeys("k, up", () => move(-1), [visible, selId]);
  useHotkeys("enter", () => sel && open(sel), [sel]);
  useHotkeys("e", () => sel && archive(sel), [sel, visible]);
  useHotkeys("u", () => sel && toggleRead(sel), [sel]);

  const counts: Record<Filter, number> = { unread, all: items.length };

  return (
    <main className="flex min-h-svh flex-col px-4 pb-16 pt-6 sm:px-6 sm:pt-10 md:pl-10 md:pr-14">
      <div className="mx-auto flex w-full max-w-[760px] flex-col">
        <div className="sticky top-12 z-10 -mx-4 -mt-6 flex flex-col gap-3.5 bg-bg px-4 pb-2 pt-6 sm:-mx-6 sm:-mt-10 sm:px-6 sm:pt-10 md:top-0">
          <motion.div variants={rise} initial="hidden" animate="show" className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1">
              <h1 className={type.title}>Inbox</h1>
              <p className={cn(type.lead, "mt-1.5")}>When someone assigns you a task, mentions you or comments on your work, and reminders before your tasks are due.</p>
            </div>
            <Button variant="ghost" size="sm" disabled={unread === 0} onClick={() => update.mutate({ all: true, read: true })}>
              Mark all read
            </Button>
          </motion.div>
          <div role="tablist" aria-label="Show" className="-ml-2.5 flex gap-0.5">
            {(["unread", "all"] as const).map((k) => {
              const on = k === filter;
              return (
                <button
                  key={k}
                  role="tab"
                  aria-selected={on}
                  onClick={() => setFilter(k)}
                  className={cn("relative h-7 rounded-[7px] px-2.5 text-[13px] font-medium transition-colors", on ? "text-ink" : "text-muted hover:text-ink-2")}
                >
                  {on && <motion.span layoutId="inbox-tab" transition={springLayout} className="absolute inset-0 rounded-[7px] bg-selected" />}
                  <span className="relative">
                    {k === "unread" ? "Unread" : "All"}
                    <span className="ml-1.5 tabular-nums text-[11px] text-ghost">{counts[k]}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {isPending ? (
          <SkeletonRows count={6} lead="avatar" lines={2} meta label="Loading your inbox" className="py-2" />
        ) : error ? (
          <p className="py-6 text-faint">{error.message}</p>
        ) : visible.length === 0 ? (
          filter === "unread" && items.length > 0 ? (
            <Empty icon={CheckCircle} title="You're all caught up" size="page">
              Everything here has been read. New mentions and assignments land at the top.
            </Empty>
          ) : (
            <Empty icon={Tray} title="Your inbox is clear" size="page">
              When someone assigns you a task, @mentions you or an agent hands you work, it shows up here.
            </Empty>
          )
        ) : (
          <ul className="-mx-2.5 flex flex-col gap-0.5">
            <AnimatePresence initial={false} mode="popLayout">
              {visible.map((n) => (
                <motion.li key={n.id} layout variants={rise} initial="hidden" animate="show" exit="exit" transition={springLayout}>
                  <Row n={n} selected={n.id === selId} onSelect={() => setSelId(n.id)} onOpen={() => open(n)} onToggleRead={() => toggleRead(n)} onArchive={() => archive(n)} />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}

        {visible.length > 0 && (
          <p className="mt-4 hidden text-[12px] text-ghost sm:block">
            <Kbd className="text-ink-2">J</Kbd> / <Kbd className="text-ink-2">K</Kbd> to move, <Kbd className="text-ink-2">Enter</Kbd> to open,{" "}
            <Kbd className="text-ink-2">E</Kbd> to archive, <Kbd className="text-ink-2">U</Kbd> to mark read or unread
          </p>
        )}
      </div>
    </main>
  );
}

function Row({
  n,
  selected,
  onSelect,
  onOpen,
  onToggleRead,
  onArchive,
}: {
  n: ApiNotification;
  selected: boolean;
  onSelect: () => void;
  onOpen: () => void;
  onToggleRead: () => void;
  onArchive: () => void;
}) {
  const unread = !n.readAt;
  return (
    <div className={cn("group relative flex items-start gap-3 rounded-[10px] p-2.5 transition-colors hover:bg-hover-soft", selected && "bg-hover")}>
      <button
        type="button"
        onClick={onOpen}
        onFocus={onSelect}
        onMouseEnter={onSelect}
        className="flex min-w-0 flex-1 items-start gap-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent/40 rounded-[8px]"
      >
        <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center">
          <NotificationFace n={n} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className={cn("line-clamp-2 text-pretty", unread ? "text-ink" : "text-muted")}>
            <NotificationLine n={n} unread={unread} />
          </span>
          {n.snippet && <span className="line-clamp-2 text-[13px] text-faint">{n.snippet}</span>}
          <span className="flex items-center gap-1.5 text-[12px] text-faint">
            <ProjectDot projectId={n.projectId} />
            <span className="truncate">{n.project}</span>
          </span>
        </span>
      </button>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <span className="flex items-center gap-1.5">
          <span className="tabular-nums text-[11px] text-ghost">{when(n.createdAt)}</span>
          {unread && <span aria-label="Unread" className="size-1.5 rounded-full bg-accent" />}
        </span>
        <span className={cn("flex gap-0.5 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100", selected && "sm:opacity-100")}>
          <Tip label={unread ? "Mark read (U)" : "Mark unread (U)"}>
            <button type="button" aria-label={unread ? "Mark read" : "Mark unread"} onClick={onToggleRead} className="inline-flex size-7 items-center justify-center rounded-md text-faint transition-colors hover:bg-hover hover:text-ink">
              {unread ? <EnvelopeOpen size={14} /> : <Envelope size={14} />}
            </button>
          </Tip>
          <Tip label="Archive (E)">
            <button type="button" aria-label="Archive" onClick={onArchive} className="inline-flex size-7 items-center justify-center rounded-md text-faint transition-colors hover:bg-hover hover:text-ink">
              <Archive size={14} />
            </button>
          </Tip>
        </span>
      </span>
    </div>
  );
}

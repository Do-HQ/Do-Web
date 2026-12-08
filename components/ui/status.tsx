"use client";

import type * as React from "react";
import { AnimatePresence, motion } from "motion/react";
import { pop } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type TaskStatus = "todo" | "doing" | "done";
export const STATUS_LABEL: Record<TaskStatus, string> = { todo: "To do", doing: "Doing", done: "Done" };
export const NEXT_STATUS: Record<TaskStatus, TaskStatus> = { todo: "doing", doing: "done", done: "todo" };

/** A project's status: a column on its board. Kind is one of the three above; icon is one of STATUS_ICONS. */
export type StatusDef = { id: string; name: string; kind: TaskStatus; icon?: string };
export const BUILTIN_STATUSES: StatusDef[] = [
  { id: "todo", name: "To do", kind: "todo" },
  { id: "doing", name: "Doing", kind: "doing" },
  { id: "done", name: "Done", kind: "done" },
];
export const KIND_LABEL: Record<TaskStatus, string> = { todo: "Not started", doing: "In progress", done: "Done" };

/** The status a task is in: its own, or the project's status for its kind (agents only change the kind). */
export function statusOf(task: { status: TaskStatus; statusId?: string }, statuses: StatusDef[]): StatusDef {
  const own = task.statusId ? statuses.find((s) => s.id === task.statusId && s.kind === task.status) : undefined;
  return own ?? statuses.find((s) => s.id === task.status) ?? statuses.find((s) => s.kind === task.status) ?? BUILTIN_STATUSES.find((s) => s.id === task.status)!;
}

/*
 * The status icon set. Each is drawn on a 16px grid with a 1.5px outline, in
 * the colour of its status's kind: grey for not started, accent for in
 * progress, ink for done. Most sit in the same ring, so a board of custom
 * statuses still reads as one family.
 */
const RING = <circle cx="8" cy="8" r="6.25" />;
const GLYPHS = {
  circle: { label: "Circle", draw: RING },
  dashed: { label: "Backlog", draw: <circle cx="8" cy="8" r="6.25" strokeDasharray="2.2 2.71" /> },
  quarter: { label: "Started", draw: <>{RING}<path d="M8 8 L8 4.5 A3.5 3.5 0 0 1 11.5 8Z" fill="currentColor" stroke="none" /></> },
  half: { label: "Halfway", draw: <>{RING}<path d="M8 8 L8 4.5 A3.5 3.5 0 0 1 8 11.5Z" fill="currentColor" stroke="none" /></> },
  "three-quarters": { label: "Nearly there", draw: <>{RING}<path d="M8 8 L8 4.5 A3.5 3.5 0 1 1 4.5 8Z" fill="currentColor" stroke="none" /></> },
  done: { label: "Done", draw: <>{RING}<circle cx="8" cy="8" r="2.4" fill="currentColor" stroke="none" /></> },
  check: { label: "Check", draw: <>{RING}<path d="M5.4 8.2 7.2 10l3.4-3.6" /></> },
  cancelled: { label: "Cancelled", draw: <>{RING}<path d="M6.1 6.1l3.8 3.8M9.9 6.1 6.1 9.9" /></> },
  paused: { label: "Paused", draw: <>{RING}<path d="M6.75 5.9v4.2M9.25 5.9v4.2" /></> },
  blocked: { label: "Blocked", draw: <>{RING}<path d="M3.6 12.4 12.4 3.6" /></> },
  waiting: { label: "Waiting", draw: <>{RING}<path d="M8 5.1V8l1.9 1.3" /></> },
  question: {
    label: "Question",
    draw: (
      <>
        {RING}
        <path d="M6.4 6.5a1.65 1.65 0 1 1 2.4 1.5c-.5.25-.8.6-.8 1.1v.2" />
        <circle cx="8" cy="11.1" r=".55" fill="currentColor" stroke="none" />
      </>
    ),
  },
  shipped: { label: "Shipped", draw: <>{RING}<path d="M6 10l4-4M7.2 6H10v2.8" /></> },
  review: {
    label: "In review",
    draw: (
      <>
        <path d="M1.75 8S4.05 3.75 8 3.75 14.25 8 14.25 8 11.95 12.25 8 12.25 1.75 8 1.75 8Z" />
        <circle cx="8" cy="8" r="1.9" />
      </>
    ),
  },
  testing: { label: "Testing", draw: <path d="M6 2.25h4M6.75 2.25v4L3.45 12a1.2 1.2 0 0 0 1.05 1.75h7a1.2 1.2 0 0 0 1.05-1.75L9.25 6.25v-4M4.9 10h6.2" /> },
  feedback: {
    label: "Feedback",
    draw: <path d="M4 3h8a1.75 1.75 0 0 1 1.75 1.75v5A1.75 1.75 0 0 1 12 11.5H7.5l-3 2.25V11.5H4a1.75 1.75 0 0 1-1.75-1.75v-5A1.75 1.75 0 0 1 4 3Z" />,
  },
  agent: { label: "Agent", draw: <path d="M8 2.25c.45 3.4 2.35 5.3 5.75 5.75-3.4.45-5.3 2.35-5.75 5.75-.45-3.4-2.35-5.3-5.75-5.75 3.4-.45 5.3-2.35 5.75-5.75Z" /> },
  flag: { label: "Flag", draw: <path d="M3.75 14V2.75M3.75 3.25h7.75L9.75 6l1.75 2.75H3.75" /> },
  star: { label: "Star", draw: <path d="M8 2.4 9.59 6.32 13.8 6.61 10.57 9.33 11.59 13.44 8 11.2 4.41 13.44 5.43 9.33 2.2 6.61 6.41 6.32Z" /> },
  bolt: { label: "Urgent", draw: <path d="M9 1.75 3.75 9h4l-1 5.25L12.25 7h-4L9 1.75Z" /> },
} satisfies Record<string, { label: string; draw: React.ReactNode }>;

export type StatusIconName = keyof typeof GLYPHS;
/** The icon set, in picker order. */
export const STATUS_ICONS = Object.entries(GLYPHS).map(([name, g]) => ({ name: name as StatusIconName, label: g.label }));
/** Each kind's icon when a status hasn't picked one. */
export const DEFAULT_ICON: Record<TaskStatus, StatusIconName> = { todo: "circle", doing: "half", done: "done" };

/** A status's icon: its own if it's one we know, else its kind's. */
export const iconOf = (kind: TaskStatus, icon?: string): StatusIconName =>
  icon && icon in GLYPHS ? (icon as StatusIconName) : DEFAULT_ICON[kind];

const KIND_COLOR: Record<TaskStatus, string> = { todo: "text-faint", doing: "text-accent", done: "text-ink" };

/**
 * A status glyph: the status's own icon, or its kind's (empty ring, half-filled
 * ring, ring with a dot), coloured by kind. Pops when it changes.
 */
export function StatusIcon({ status, icon, size = 14, className }: { status: TaskStatus; icon?: string; size?: number; className?: string }) {
  const name = iconOf(status, icon);
  // The plain rings are lighter when nothing has started, like an empty checkbox.
  const color = status === "todo" && (name === "circle" || name === "dashed") ? "text-disabled" : KIND_COLOR[status];
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", color, className)} style={{ width: size, height: size }}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.svg
          key={`${status}-${name}`}
          variants={pop}
          initial="hidden"
          animate="show"
          exit="exit"
          viewBox="0 0 16 16"
          width={size}
          height={size}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className="absolute inset-0 overflow-visible"
        >
          {GLYPHS[name].draw}
        </motion.svg>
      </AnimatePresence>
    </span>
  );
}

/** A task's status icon, in its project's status (so custom statuses show their own icon). */
export function TaskStatusIcon({ task, statuses, size, className }: { task: { status: TaskStatus; statusId?: string }; statuses: StatusDef[]; size?: number; className?: string }) {
  const def = statusOf(task, statuses);
  return <StatusIcon status={task.status} icon={def.icon} size={size} className={className} />;
}

export type Priority = 0 | 1 | 2 | 3 | 4;
export const PRIORITY_LABEL = ["No priority", "Low", "Medium", "High", "Urgent"] as const;

/** Linear-style priority bars; urgent is an outlined "!". */
export function PriorityIcon({ priority, className }: { priority: Priority; className?: string }) {
  if (priority === 4) {
    return (
      <span
        title={PRIORITY_LABEL[4]}
        className={cn("inline-flex size-[13px] items-center justify-center rounded-[4px] border-[1.5px] border-accent text-[9px] font-bold text-accent", className)}
      >
        !
      </span>
    );
  }
  return (
    <span title={PRIORITY_LABEL[priority]} className={cn("inline-flex h-3 items-end gap-[2px]", className)}>
      {[5, 8, 11].map((h, i) => (
        <span
          key={h}
          className="w-[3px] rounded-[1px] transition-colors duration-200"
          style={{ height: h, background: priority > i ? "var(--muted)" : "var(--track)" }}
        />
      ))}
    </span>
  );
}

"use client";

import { AnimatePresence, motion } from "motion/react";
import { pop } from "@/lib/motion";
import { cn } from "@/lib/utils";

export type TaskStatus = "todo" | "doing" | "done";
export const STATUS_LABEL: Record<TaskStatus, string> = { todo: "To do", doing: "Doing", done: "Done" };
export const NEXT_STATUS: Record<TaskStatus, TaskStatus> = { todo: "doing", doing: "done", done: "todo" };

/** Outline status glyphs: empty ring, half-filled ring, ring with a dot. Pops when it changes. */
export function StatusIcon({ status, size = 14, className }: { status: TaskStatus; size?: number; className?: string }) {
  return (
    <span className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={status}
          variants={pop}
          initial="hidden"
          animate="show"
          exit="exit"
          className={cn(
            "absolute inset-0 flex items-center justify-center rounded-full border-[1.5px]",
            status === "todo" && "border-disabled",
            status === "doing" && "border-accent",
            status === "done" && "border-ink",
          )}
        >
          {status === "doing" && (
            <span
              className="block rounded-full"
              style={{ width: size * 0.5, height: size * 0.5, backgroundImage: "conic-gradient(var(--accent) 0 50%, transparent 50% 100%)" }}
            />
          )}
          {status === "done" && <span className="block rounded-full bg-ink" style={{ width: size * 0.3, height: size * 0.3 }} />}
        </motion.span>
      </AnimatePresence>
    </span>
  );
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

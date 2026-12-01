"use client";

import { motion } from "motion/react";
import { useTaskImpact } from "@/hooks/api/use-insights";
import { ImpactPoints, dueWords } from "@/components/home/home-focus";
import { rise } from "@/lib/motion";
import { cn } from "@/lib/utils";

const TONE = {
  high: { label: "At risk", cls: "bg-[color-mix(in_oklab,var(--warn-ink)_13%,transparent)] text-warn-ink" },
  medium: { label: "Watch", cls: "bg-accent-soft text-accent-ink" },
  low: { label: "On track", cls: "bg-hover text-muted" },
} as const;

/**
 * "If this slips": what this task's timing means for its project, in the task
 * panel. Shown for open tasks with a due date; worked out from dates (no AI).
 */
export function TaskImpact({ taskId, done }: { taskId: string; done: boolean }) {
  const { data: im } = useTaskImpact(done ? null : taskId);
  if (!im || done || im.dueIn === null) return null;
  const tone = TONE[im.level];
  return (
    <motion.section variants={rise} initial="hidden" animate="show" aria-labelledby={`slip-${taskId}`} className="flex flex-col gap-2.5 rounded-xl bg-hover-soft p-3.5">
      <div className="flex items-center gap-2">
        <h3 id={`slip-${taskId}`} className="text-[13px] font-medium text-ink">
          If this slips
        </h3>
        <span className={cn("rounded-full px-1.5 py-px text-[11px] font-medium", tone.cls)}>{tone.label}</span>
        <span className="flex-1" />
        <span className={cn("tabular-nums text-[12px]", im.dueIn < 0 ? "font-medium text-warn-ink" : "text-muted")}>{dueWords(im.dueIn)}</span>
      </div>
      <p className="text-pretty font-medium text-ink-2">{im.headline}</p>
      <ImpactPoints impact={im} />
    </motion.section>
  );
}

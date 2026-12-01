"use client";

import { motion } from "motion/react";
import { useTaskImpact } from "@/hooks/api/use-insights";
import { ImpactPoints, RiskLabel, dueWords } from "@/components/home/home-focus";
import { rise } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * "If this slips": what this task's timing means for its project, in the task
 * panel. A section like Comments (heading, then content on the page), not a
 * card. Shown for open tasks with a due date; worked out from dates (no AI).
 */
export function TaskImpact({ taskId, projectId, done }: { taskId: string; projectId: string; done: boolean }) {
  const { data: im } = useTaskImpact(done ? null : taskId);
  if (!im || done || im.dueIn === null) return null;
  return (
    <motion.section variants={rise} initial="hidden" animate="show" aria-labelledby={`slip-${taskId}`} className="flex flex-col gap-2">
      <div className="flex items-center gap-2.5">
        <h3 id={`slip-${taskId}`} className="text-[13px] font-semibold text-muted">
          If this slips
        </h3>
        <RiskLabel level={im.level} />
        <span className="flex-1" />
        <span className={cn("tabular-nums text-[12px]", im.dueIn < 0 ? "font-medium text-warn-ink" : "text-faint")}>{dueWords(im.dueIn)}</span>
      </div>
      <p className="text-pretty font-medium text-ink">{im.headline}</p>
      <ImpactPoints impact={im} projectId={projectId} />
    </motion.section>
  );
}

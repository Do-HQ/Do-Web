"use client";

import { useTaskActions } from "@/hooks/api/use-tasks";
import { useVisibleTasks } from "@/lib/task-filter";
import { useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion, type PanInfo } from "motion/react";
import { useProject } from "@/lib/project-store";
import { springLayout } from "@/lib/motion";
import type { Task } from "@/lib/types";
import { useMedia } from "@/hooks/use-media";
import { LiveDot, OwnerChip } from "@/components/ui/identity";
import { StatusIcon, STATUS_LABEL, type TaskStatus } from "@/components/ui/status";
import { cn } from "@/lib/utils";

const ORDER: TaskStatus[] = ["todo", "doing", "done"];

/** Which column (if any) is under a viewport point. */
function columnAt(x: number, y: number): TaskStatus | null {
  for (const el of document.elementsFromPoint(x, y)) {
    const s = (el as HTMLElement).dataset?.column as TaskStatus | undefined;
    if (s) return s;
  }
  return null;
}

/**
 * Same tasks as the table, by status. With a mouse or trackpad, drag a card
 * into another column; when it lands, the shared layout animation carries it
 * into place. On touch screens the board scrolls sideways instead, and the
 * status circle (or the task sheet) moves a card.
 */
export function TaskBoard({ scope }: { scope: string }) {
  const tasks = useVisibleTasks();
  const { setStatus } = useTaskActions();
  const [hover, setHover] = useState<TaskStatus | null>(null);
  const canDrag = useMedia("(pointer: fine)");

  return (
    <LayoutGroup id={`board-${scope}`}>
      <div className="-mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-2 pt-2 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-3 sm:overflow-visible sm:px-0">
        {ORDER.map((status) => {
          const cards = tasks.filter((t) => t.status === status);
          return (
            <div
              key={status}
              data-column={status}
              className={cn(
                "flex w-[78vw] max-w-[320px] shrink-0 snap-start flex-col gap-1 rounded-2xl p-1 transition-colors duration-200 sm:w-auto sm:max-w-none",
                hover === status && "bg-hover-soft",
              )}
            >
              <div className="pointer-events-none flex h-[30px] items-center gap-2 px-1.5">
                <StatusIcon status={status} size={12} />
                <span className="font-medium">{STATUS_LABEL[status]}</span>
                <span className="tabular-nums text-[11px] text-ghost">{cards.length}</span>
              </div>
              <AnimatePresence initial={false}>
                {cards.map((t) => (
                  <Card
                    key={t.id}
                    task={t}
                    scope={scope}
                    draggable={canDrag}
                    onHover={setHover}
                    onDrop={(to) => {
                      setHover(null);
                      if (to && to !== t.status) setStatus(t.id, to);
                    }}
                  />
                ))}
              </AnimatePresence>
              {cards.length === 0 && <div className="pointer-events-none mx-1.5 rounded-xl py-6 text-center text-[12px] text-ghost">Drop here</div>}
            </div>
          );
        })}
      </div>
    </LayoutGroup>
  );
}

function Card({
  task: t,
  scope,
  draggable,
  onHover,
  onDrop,
}: {
  task: Task;
  scope: string;
  draggable: boolean;
  onHover: (s: TaskStatus | null) => void;
  onDrop: (s: TaskStatus | null) => void;
}) {
  const openTask = useProject((s) => s.openTask);
  const { cycleStatus: cycle } = useTaskActions();
  const [dragging, setDragging] = useState(false);
  const moved = useRef(false);

  const point = (info: PanInfo) => ({ x: info.point.x - window.scrollX, y: info.point.y - window.scrollY });

  return (
    <motion.div
      layout
      layoutId={`${scope}-card-${t.id}`}
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97 }}
      transition={springLayout}
      drag={draggable}
      dragSnapToOrigin
      dragMomentum={false}
      dragElastic={0.18}
      whileDrag={{ scale: 1.03, rotate: 1.2, zIndex: 40, cursor: "grabbing" }}
      onDragStart={() => {
        moved.current = true;
        setDragging(true);
      }}
      onDrag={(_, info) => {
        const p = point(info);
        onHover(columnAt(p.x, p.y));
      }}
      onDragEnd={(_, info) => {
        const p = point(info);
        setDragging(false);
        onDrop(columnAt(p.x, p.y));
        setTimeout(() => (moved.current = false), 0);
      }}
      onClick={() => !moved.current && openTask(t.id)}
      className={cn("relative rounded-xl", draggable && "cursor-grab", dragging && "pointer-events-none")}
      role="button"
      tabIndex={0}
      aria-label={`${t.title}, ${STATUS_LABEL[t.status]}. Open task`}
      onKeyDown={(e) => e.key === "Enter" && openTask(t.id)}
    >
      <div className={cn("flex flex-col gap-2 rounded-xl p-2.5 transition-colors hover:bg-hover-soft", dragging && "bg-float")}>
        <span className="flex items-start gap-2">
          <button
            type="button"
            onPointerDownCapture={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              cycle(t.id);
            }}
            aria-label={`Move ${t.title} to the next status`}
            className="mt-0.5 inline-flex rounded-full active:scale-90"
          >
            <StatusIcon status={t.status} />
          </button>
          <span className={cn("font-medium", t.status === "done" ? "text-faint" : "text-ink")}>{t.title}</span>
        </span>
        {t.live && t.status !== "done" && (
          <span className="inline-flex items-center gap-1.5 pl-6 text-[12px] text-accent-ink">
            <LiveDot />
            {t.live}
          </span>
        )}
        <span className="flex items-center gap-2 pl-6">
          <OwnerChip owner={t.owner} className="flex-1" />
          <span className="tabular-nums text-[11px] text-ghost">{t.due ?? "—"}</span>
        </span>
      </div>
    </motion.div>
  );
}

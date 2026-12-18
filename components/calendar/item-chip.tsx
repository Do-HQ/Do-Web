"use client";

import { createContext, useContext, type CSSProperties, type ReactElement } from "react";
import { format } from "date-fns";
import type { CalItem } from "@/lib/calendar-data";
import { PriorityIcon, StatusIcon } from "@/components/ui/status";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { cn } from "@/lib/utils";
import { dragJustEnded, dragSource, landKey, useDrag, type DropFn } from "./drag";

/** A project color mixed into the page background: soft fills for events. */
export const tint = (color: string, pct: number) => `color-mix(in oklab, ${color} ${pct}%, var(--bg))`;

export type OpenFn = (item: CalItem, anchor?: HTMLElement) => void;

/**
 * Lets a view wrap each chip, e.g. the project calendar adds the task menu on
 * right-click. Without a provider, chips are as they are.
 */
export const ChipWrapContext = createContext<((item: CalItem, chip: ReactElement) => ReactElement) | null>(null);

/** A task that's past its due date and not done. */
export function isOverdue(item: CalItem) {
  if (item.kind !== "task" || item.task.status === "done") return false;
  const due = item.task.dueDate;
  const today = format(new Date(), "yyyy-MM-dd");
  return due ? due < today : format(item.date, "yyyy-MM-dd") < today;
}

/** The inside of a chip, shared by the chip itself and the drag ghost. */
export function ChipBody({ item, dense = true }: { item: CalItem; dense?: boolean }) {
  const done = item.kind === "task" && item.task.status === "done";
  // The middle days of a multi-day task are just the bar; its title shows where it starts and at each week's start.
  if (item.kind === "task" && item.seg && item.seg !== "start" && !item.lead) return <span className="sr-only">{item.title}</span>;
  const late = isOverdue(item);
  const owner = item.kind === "task" ? item.task.owner : null;
  return (
    <>
      {item.kind === "task" && <StatusIcon status={item.task.status} icon={item.statusIcon} size={dense ? 11 : 12} />}
      {item.kind === "event" && <span aria-hidden className="w-[3px] shrink-0 self-stretch rounded-full" style={{ background: item.color, margin: dense ? "4px 0" : "6px 0" }} />}
      {item.kind === "run" && <AgentMark size={dense ? 11 : 12} />}
      {(item.kind !== "task" || item.time) && <span className={cn("shrink-0 tabular-nums", dense ? "text-[11px]" : "text-[12px]", item.kind === "run" ? "text-faint" : "text-muted")}>{item.time}</span>}
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          done && "text-faint line-through",
          !done && item.kind === "event" && "font-medium text-ink",
          !done && item.kind === "task" && (late ? "text-warn-ink" : "text-ink-2"),
          item.kind === "run" && "text-muted",
        )}
      >
        {item.title}
      </span>
      {/* In a narrow day, the title matters more than the extras. */}
      {item.kind === "task" && item.rich && item.task.priority >= 3 && !done && (
        <span className="inline-flex @max-[150px]:hidden">
          <PriorityIcon priority={item.task.priority} />
        </span>
      )}
      {item.kind === "task" && item.rich && owner && owner.kind !== "pending" && owner.id ? (
        <span className="inline-flex @max-[110px]:hidden">
          {owner.kind === "agent" ? <AgentMark size={12} agent={owner} /> : <PersonAvatar user={{ ...owner, name: owner.fullName ?? owner.name }} size={14} />}
        </span>
      ) : (
        item.kind === "task" && !item.rich && <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: item.color }} />
      )}
    </>
  );
}

/** A multi-day task's day reaches across the cell padding so its days read as one bar. */
function segClass(item: CalItem) {
  if (item.kind !== "task" || !item.seg) return "";
  return cn(
    item.seg === "start" && "-mr-[5px] rounded-r-none",
    item.seg === "mid" && "-mx-[5px] rounded-none",
    item.seg === "end" && "-ml-[5px] rounded-l-none",
  );
}

export function chipStyle(item: CalItem): CSSProperties | undefined {
  if (item.kind === "event") return { background: tint(item.color, 13) };
  if (item.kind === "task" && item.seg) return { background: tint(item.color, isOverdue(item) ? 10 : 15) };
  return undefined;
}

export function itemLabel(item: CalItem) {
  if (item.kind === "task") return `${item.title}, task due ${format(item.date, "MMM d")}${item.time ? ` at ${item.time}` : ""}`;
  if (item.kind === "run") return `${item.title}, ${item.agent} at ${item.time}`;
  return `${item.title}, ${item.time} to ${item.end}`;
}

/** One item in a month cell, the all-day row or a day list. Tasks and events can be dragged when `onDrop` is set. */
export function ItemChip({ item, onOpen, dense, onDrop, className }: { item: CalItem; onOpen: OpenFn; dense?: boolean; onDrop?: DropFn; className?: string }) {
  const key = landKey(item);
  const lifted = useDrag((s) => s.phase === "drag" && s.item?.id === item.id);
  const landing = useDrag((s) => s.phase === "drop" && s.landed === key);
  const canDrag = !!onDrop && item.kind !== "run" && !(item.kind === "event" && item.event.external);
  const wrap = useContext(ChipWrapContext);
  const chip = (
    <button
      type="button"
      data-chip={key}
      aria-label={itemLabel(item)}
      {...(canDrag ? dragSource(item, onDrop) : {})}
      onClick={(e) => {
        e.stopPropagation();
        if (dragJustEnded()) return;
        onOpen(item, e.currentTarget);
      }}
      style={{ ...chipStyle(item), opacity: landing ? 0 : lifted ? 0.35 : 1 }}
      className={cn(
        "group/chip flex w-full min-w-0 select-none items-center gap-1.5 rounded-[6px] px-1.5 text-left transition-[background-color,opacity,filter] duration-150",
        dense ? "h-[22px] text-[12px]" : "h-7 text-[13px]",
        item.kind === "event" ? "hover:brightness-[0.97] dark:hover:brightness-125" : "hover:bg-hover",
        canDrag && "cursor-grab active:cursor-grabbing",
        segClass(item),
        className,
      )}
    >
      <ChipBody item={item} dense={dense} />
    </button>
  );
  return wrap ? wrap(item, chip) : chip;
}

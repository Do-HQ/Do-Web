"use client";

import { createContext, useContext, type CSSProperties, type ReactElement } from "react";
import { format } from "date-fns";
import type { CalItem } from "@/lib/calendar-data";
import { StatusIcon } from "@/components/ui/status";
import { AgentMark } from "@/components/ui/identity";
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

/** The inside of a chip, shared by the chip itself and the drag ghost. */
export function ChipBody({ item, dense = true }: { item: CalItem; dense?: boolean }) {
  const done = item.kind === "task" && item.task.status === "done";
  return (
    <>
      {item.kind === "task" && <StatusIcon status={item.task.status} size={dense ? 11 : 12} />}
      {item.kind === "event" && <span aria-hidden className="w-[3px] shrink-0 self-stretch rounded-full" style={{ background: item.color, margin: dense ? "4px 0" : "6px 0" }} />}
      {item.kind === "run" && <AgentMark size={dense ? 11 : 12} />}
      {item.kind !== "task" && <span className={cn("shrink-0 tabular-nums", dense ? "text-[11px]" : "text-[12px]", item.kind === "run" ? "text-faint" : "text-muted")}>{item.time}</span>}
      <span
        className={cn(
          "min-w-0 flex-1 truncate",
          done && "text-faint line-through",
          !done && item.kind === "event" && "font-medium text-ink",
          !done && item.kind === "task" && "text-ink-2",
          item.kind === "run" && "text-muted",
        )}
      >
        {item.title}
      </span>
      {item.kind === "task" && <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ background: item.color }} />}
    </>
  );
}

export function chipStyle(item: CalItem): CSSProperties | undefined {
  return item.kind === "event" ? { background: tint(item.color, 13) } : undefined;
}

export function itemLabel(item: CalItem) {
  if (item.kind === "task") return `${item.title}, task due ${format(item.date, "MMM d")}`;
  if (item.kind === "run") return `${item.title}, ${item.agent} at ${item.time}`;
  return `${item.title}, ${item.time} to ${item.end}`;
}

/** One item in a month cell, the all-day row or a day list. Tasks and events can be dragged when `onDrop` is set. */
export function ItemChip({ item, onOpen, dense, onDrop, className }: { item: CalItem; onOpen: OpenFn; dense?: boolean; onDrop?: DropFn; className?: string }) {
  const key = landKey(item);
  const lifted = useDrag((s) => s.phase === "drag" && s.item?.id === item.id);
  const landing = useDrag((s) => s.phase === "drop" && s.landed === key);
  const canDrag = !!onDrop && item.kind !== "run";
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
        className,
      )}
    >
      <ChipBody item={item} dense={dense} />
    </button>
  );
  return wrap ? wrap(item, chip) : chip;
}

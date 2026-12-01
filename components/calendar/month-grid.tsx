"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { eachDayOfInterval, endOfMonth, endOfWeek, format, getISOWeek, isSameMonth, isToday, startOfMonth, startOfWeek } from "date-fns";
import { dayKey, projectsNow, type CalItem } from "@/lib/calendar-data";
import { Plus } from "@/components/ui/icons";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { springSoft } from "@/lib/motion";
import { useDrag, type DropFn } from "./drag";
import { ItemChip, type OpenFn } from "./item-chip";

export { ItemChip } from "./item-chip";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const WEEK = { weekStartsOn: 1 } as const;

type GridProps = {
  month: Date;
  /** -1 / 1 slides the new month in from that side. */
  dir: number;
  items: CalItem[];
  onOpen: OpenFn;
  /** Fixed number of chips per day. Leave unset with `fill` to fit as many as the cell height allows. */
  maxPerDay?: number;
  /** Click on empty space in a day. */
  onCreate?: (day: Date) => void;
  /** Click on a day number. */
  onPickDay?: (day: Date) => void;
  /** Click on a week number. */
  onPickWeek?: (monday: Date) => void;
  /** Enables dragging tasks (and events) between days. */
  onDrop?: DropFn;
  weekNumbers?: boolean;
  /** Stretch rows to fill the parent's height. */
  fill?: boolean;
  /** Marks on particular days, e.g. a project's deadline and the days after it. */
  decor?: (day: Date) => DayDecor | undefined;
};

/** `label` shows beside the day's number; `after` shades the day (past the deadline). */
export type DayDecor = { label?: string; after?: boolean };

/**
 * Month grid used by the Calendar page and the Tasks block's calendar view.
 * Hairline grid, several items per day, "+N more", drag between days.
 */
export function MonthGrid({ month, dir, items, onOpen, maxPerDay, onCreate, onPickDay, onPickWeek, onDrop, weekNumbers, fill, decor }: GridProps) {
  const days = useMemo(() => eachDayOfInterval({ start: startOfWeek(startOfMonth(month), WEEK), end: endOfWeek(endOfMonth(month), WEEK) }), [month]);
  const byDay = useMemo(() => {
    const m = new Map<string, CalItem[]>();
    for (const i of items) {
      const k = dayKey(i.date);
      const l = m.get(k);
      if (l) l.push(i);
      else m.set(k, [i]);
    }
    return m;
  }, [items]);
  const rows = days.length / 7;

  // Fit as many chips as the cell height allows when filling the page.
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(3);
  useEffect(() => {
    if (!fill || !ref.current) return;
    const el = ref.current;
    const ro = new ResizeObserver(() => {
      const cell = el.clientHeight / rows;
      setFit(Math.max(1, Math.floor((cell - 34) / 23)));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fill, rows]);
  const max = maxPerDay ?? (fill ? fit : 3);

  const cols = weekNumbers ? "grid-cols-[30px_repeat(7,minmax(0,1fr))]" : "grid-cols-7";

  return (
    <div className={cn("flex min-w-0 flex-col", fill && "min-h-0 flex-1")}>
      <div className={cn("grid pb-1.5 text-[12px] text-faint", cols)}>
        {weekNumbers && <span />}
        {WEEKDAYS.map((d, i) => (
          <span key={d} className={cn("px-2", i >= 5 && "text-ghost")}>
            <span className="sm:hidden">{d.charAt(0)}</span>
            <span className="hidden sm:inline">{d}</span>
          </span>
        ))}
      </div>
      <div ref={ref} className={cn("relative overflow-hidden border-t border-rule", fill && "flex-1")} style={fill ? { minHeight: rows * 96 } : undefined}>
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={month.toISOString()}
            initial={{ opacity: 0, x: dir * 48 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -48 }}
            transition={springSoft}
            className={cn("grid", cols, fill && "h-full")}
            style={fill ? { gridTemplateRows: `repeat(${rows}, minmax(96px, 1fr))` } : undefined}
          >
            {days.map((day, i) => (
              <WeekNumberAnd key={day.toISOString()} show={!!weekNumbers && i % 7 === 0} day={day} onPickWeek={onPickWeek}>
                <DayCell
                  day={day}
                  col={i % 7}
                  inMonth={isSameMonth(day, month)}
                  list={byDay.get(dayKey(day)) ?? NONE}
                  max={max}
                  fill={fill}
                  onOpen={onOpen}
                  onCreate={onCreate}
                  onPickDay={onPickDay}
                  onDrop={onDrop}
                  decor={decor?.(day)}
                />
              </WeekNumberAnd>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

const NONE: CalItem[] = [];
/** Faint diagonal lines: days past the deadline. */
const AFTER = { backgroundImage: "repeating-linear-gradient(135deg, transparent 0 7px, var(--hover) 7px 8px)" };

function WeekNumberAnd({ show, day, onPickWeek, children }: { show: boolean; day: Date; onPickWeek?: (d: Date) => void; children: React.ReactNode }) {
  if (!show) return <>{children}</>;
  return (
    <>
      <button
        type="button"
        onClick={() => onPickWeek?.(day)}
        aria-label={`Week ${getISOWeek(day)}`}
        className="border-b border-rule pt-2 text-center text-[11px] tabular-nums text-ghost transition-colors hover:bg-hover-soft hover:text-ink-2"
      >
        {getISOWeek(day)}
      </button>
      {children}
    </>
  );
}

function DayCell({
  day,
  col,
  inMonth,
  list,
  max,
  fill,
  onOpen,
  onCreate,
  onPickDay,
  onDrop,
  decor,
}: {
  day: Date;
  col: number;
  inMonth: boolean;
  list: CalItem[];
  max: number;
  fill?: boolean;
  onOpen: OpenFn;
  onCreate?: (d: Date) => void;
  onPickDay?: (d: Date) => void;
  onDrop?: DropFn;
  decor?: DayDecor;
}) {
  const key = dayKey(day);
  const over = useDrag((s) => s.item !== null && s.over?.day === key);
  const today = isToday(day);
  const weekend = col >= 5;
  // Keep one row for "+N more" when it's needed.
  const shown = list.length > max ? list.slice(0, Math.max(0, max - 1)) : list;
  const extra = list.length - shown.length;

  return (
    <div
      data-drop-day={key}
      onClick={() => onCreate?.(day)}
      className={cn(
        "group/cell relative flex min-w-0 flex-col gap-px overflow-hidden border-b border-rule p-1 transition-colors duration-150",
        !fill && "min-h-[64px] sm:min-h-[112px]",
        col < 6 && "border-r",
        weekend && "bg-hover-soft/60",
        today && "bg-accent-soft/25",
        onCreate && "cursor-default",
        over && "bg-accent-soft/60",
      )}
      style={decor?.after && !over ? AFTER : undefined}
    >
      <div className="flex h-6 items-center gap-1 pl-0.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            (onPickDay ?? onCreate)?.(day);
          }}
          aria-label={format(day, "EEEE, MMMM d")}
          className={cn(
            "inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-[12px] tabular-nums transition-colors",
            today ? "bg-accent-soft font-semibold text-accent-ink" : inMonth ? "text-ink-2 hover:bg-hover" : "text-ghost hover:bg-hover",
          )}
        >
          {day.getDate() === 1 ? format(day, "MMM d") : format(day, "d")}
        </button>

        <span className="flex-1" />
        {onCreate && (
          <span aria-hidden className="mr-0.5 hidden size-5 items-center justify-center rounded-[5px] text-faint opacity-0 transition-opacity group-hover/cell:opacity-100 sm:inline-flex">
            <Plus size={12} />
          </span>
        )}
      </div>

      {decor?.label && (
        <span className="mx-0.5 mb-px truncate rounded-[5px] bg-accent-soft px-1.5 py-px text-[10px] font-semibold uppercase tracking-[0.04em] text-accent-ink">{decor.label}</span>
      )}

      {/* Phones: colored dots; tap for the day's list. */}
      {list.length > 0 && (
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              onClick={(e) => e.stopPropagation()}
              aria-label={`${list.length} ${list.length === 1 ? "item" : "items"} on ${format(day, "MMM d")}`}
              className="flex min-h-5 flex-wrap content-start gap-[3px] px-1 pt-0.5 sm:hidden"
            >
              {list.slice(0, 6).map((i) => (
                <span key={i.id} className={cn("size-[5px] rounded-full", !inMonth && "opacity-50")} style={{ background: i.kind === "run" ? "var(--accent)" : i.color }} />
              ))}
            </button>
          </PopoverTrigger>
          <DayList day={day} list={list} onOpen={onOpen} onCreate={onCreate} onPickDay={onPickDay} />
        </Popover>
      )}

      {/* A container, so chips can drop their extras when the day is narrow. */}
      <div className={cn("@container hidden min-w-0 flex-col gap-px sm:flex", !inMonth && "opacity-55")}>
        {shown.map((i) => (
          <motion.div key={i.id} layout="position" transition={springSoft}>
            <ItemChip item={i} onOpen={onOpen} dense onDrop={onDrop} />
          </motion.div>
        ))}
        {extra > 0 && (
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                onClick={(e) => e.stopPropagation()}
                className="h-[22px] rounded-[6px] px-1.5 text-left text-[12px] font-medium text-faint transition-colors hover:bg-hover hover:text-ink-2"
              >
                {extra} more
              </button>
            </PopoverTrigger>
            <DayList day={day} list={list} onOpen={onOpen} onCreate={onCreate} onPickDay={onPickDay} />
          </Popover>
        )}
      </div>
    </div>
  );
}

export function DayList({ day, list, onOpen, onCreate, onPickDay }: { day: Date; list: CalItem[]; onOpen: OpenFn; onCreate?: (d: Date) => void; onPickDay?: (d: Date) => void }) {
  return (
    <PopoverContent className="w-[288px]" onClick={(e) => e.stopPropagation()}>
      <div className="flex items-center gap-1 px-1.5 pb-1.5 pt-1">
        <button type="button" disabled={!onPickDay} onClick={() => onPickDay?.(day)} className="flex-1 text-left text-[12px] text-muted enabled:hover:text-ink">
          <span className="font-semibold text-ink">{format(day, "EEEE")}</span> {format(day, "MMMM d")}
        </button>
        {onCreate && (
          <button type="button" aria-label="New event" onClick={() => onCreate(day)} className="inline-flex size-6 items-center justify-center rounded-[6px] text-muted transition-colors hover:bg-float-item hover:text-ink">
            <Plus size={13} />
          </button>
        )}
      </div>
      <div className="flex max-h-[320px] flex-col gap-px overflow-y-auto">
        {list.map((i) => (
          <div key={i.id} className="flex min-w-0 items-center">
            <ItemChip item={i} onOpen={onOpen} className="hover:bg-float-item" />
          </div>
        ))}
      </div>
      <p className="px-1.5 pb-0.5 pt-1.5 text-[11px] text-faint">
        {summary(list)}
      </p>
    </PopoverContent>
  );
}

function summary(list: CalItem[]) {
  const projects = new Set(list.map((i) => i.projectId).filter(Boolean));
  const names = projectsNow().filter((p) => projects.has(p.id)).map((p) => p.name);
  const n = list.length;
  return `${n} ${n === 1 ? "item" : "items"}${names.length ? ` · ${names.join(", ")}` : ""}`;
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { format, isToday, isWeekend } from "date-fns";
import {
  dayKey,
  isTimed,
  timeLabel,
  type CalItem,
  type TimedItem,
} from "@/lib/calendar-data";
import { CaretDown, MapPin, VideoCamera } from "@/components/ui/icons";
import { AgentMark } from "@/components/ui/identity";
import { Popover, PopoverTrigger } from "@/components/ui/popover";
import { springSoft } from "@/lib/motion";
import { useIsPhone } from "@/hooks/use-media";
import { cn } from "@/lib/utils";
import {
  dragJustEnded,
  dragSource,
  landKey,
  useDrag,
  type DropFn,
} from "./drag";
import { ItemChip, tint, type OpenFn } from "./item-chip";
import { DayList } from "./month-grid";
import { useNow } from "./use-now";

type Props = {
  days: Date[];
  items: CalItem[];
  onOpen: OpenFn;
  onCreate: (day: Date, startMin?: number) => void;
  onPickDay?: (day: Date) => void;
  onDrop?: DropFn;
  /** Dragging the bottom edge of a meeting or a task with a time: its new length in minutes. */
  onResize?: (item: TimedItem, minutes: number) => void;
  /** Changes when the range changes; drives the slide. */
  rangeKey: string;
  dir: number;
};

type Placed = {
  item: TimedItem;
  col: number;
  cols: number;
  top: number;
  bottom: number;
};

/** Side-by-side columns for overlapping items; clusters that don't overlap get the full width. */
function layoutDay(list: TimedItem[], start: number, end: number): Placed[] {
  const sorted = [...list].sort(
    (a, b) => a.startMin - b.startMin || b.endMin - a.endMin,
  );
  const out: Placed[] = [];
  let cluster: Placed[] = [];
  let colEnds: number[] = [];
  let clusterEnd = -1;
  const flush = () => {
    for (const p of cluster) p.cols = colEnds.length;
    out.push(...cluster);
    cluster = [];
    colEnds = [];
  };
  for (const item of sorted) {
    const top = Math.max(start, Math.min(end - 15, item.startMin));
    const bottom = Math.min(end, Math.max(top + 20, item.endMin));
    if (top >= clusterEnd) flush();
    let col = colEnds.findIndex((e) => e <= top);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(bottom);
    } else colEnds[col] = bottom;
    clusterEnd = Math.max(clusterEnd, bottom);
    cluster.push({ item, col, cols: 1, top, bottom });
  }
  flush();
  return out;
}

export function TimeGrid({
  days,
  items,
  onOpen,
  onCreate,
  onPickDay,
  onDrop,
  onResize,
  rangeKey,
  dir,
}: Props) {
  const phone = useIsPhone();
  const hourH = phone ? 44 : 48;
  // Always the whole day, so nothing early or late gets squeezed in.
  const start = 0;
  const end = 24 * 60;
  const hours = 24;
  const gutter = phone ? 38 : 52;
  const single = days.length === 1;
  const cols = {
    gridTemplateColumns: `${gutter}px repeat(${days.length}, minmax(0, 1fr))`,
  };

  const { allDay, timed } = useMemo(() => {
    const allDay = new Map<string, CalItem[]>();
    const timed = new Map<string, Placed[]>();
    for (const d of days) {
      const k = dayKey(d);
      const list = items.filter((i) => dayKey(i.date) === k);
      allDay.set(
        k,
        list.filter((i) => !isTimed(i)),
      );
      timed.set(k, layoutDay(list.filter(isTimed), start, end));
    }
    return { allDay, timed };
  }, [days, items, start, end]);

  const maxAllDay = Math.max(0, ...[...allDay.values()].map((l) => l.length));
  const [expanded, setExpanded] = useState(false);
  const cap = expanded ? Infinity : single ? 6 : 3;

  const now = useNow();
  const nowDate = now ? new Date(now) : null;
  const nowMin = nowDate ? nowDate.getHours() * 60 + nowDate.getMinutes() : -1;
  const showNow =
    nowDate !== null &&
    days.some((d) => isToday(d)) &&
    nowMin >= start &&
    nowMin <= end;
  const nowTop = ((nowMin - start) / 60) * hourH;

  // Open where the day is happening: just before now on today, else at the
  // first timed item, else at 8:00. Only when the range changes, not on every tick.
  const scroller = useRef<HTMLDivElement>(null);
  const hasToday = days.some((d) => isToday(d));
  const first = Math.min(
    ...[...timed.values()].flat().map((p) => p.top),
    8 * 60,
  );
  const target = hasToday ? nowMin - 90 : first - 30;
  const targetRef = useRef(target);
  useEffect(() => {
    targetRef.current = target;
  });
  const ready = !hasToday || nowMin >= 0;
  useEffect(() => {
    const el = scroller.current;
    if (!el || !ready) return;
    el.scrollTop = Math.max(0, (targetRef.current / 60) * hourH);
  }, [rangeKey, hourH, ready]);

  const slide = {
    initial: { opacity: 0, x: dir * 32 },
    animate: { opacity: 1, x: 0 },
    transition: springSoft,
  };

  return (
    <div
      ref={scroller}
      className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain"
    >
      {/* Sticky header: day names and the all-day / tasks row. */}
      <div className="sticky top-0 z-20 bg-bg">
        <motion.div
          key={`h-${rangeKey}`}
          {...slide}
          className="grid"
          style={cols}
        >
          <span />
          {days.map((d) => {
            const today = isToday(d);
            return (
              <button
                key={d.toISOString()}
                type="button"
                disabled={!onPickDay}
                onClick={() => onPickDay?.(d)}
                className={cn(
                  "flex min-w-0 items-baseline gap-1.5 px-2 pb-2 pt-1 text-left transition-colors enabled:hover:text-ink",
                  single
                    ? "flex-row"
                    : "flex-col items-start gap-0 sm:flex-row sm:items-baseline sm:gap-1.5",
                )}
              >
                <span
                  className={cn(
                    "text-[12px]",
                    today ? "font-medium text-accent-ink" : "text-faint",
                  )}
                >
                  <span className="sm:hidden">
                    {format(d, single ? "EEEE" : "EEEEE")}
                  </span>
                  <span className="hidden sm:inline">
                    {format(d, single ? "EEEE" : "EEE")}
                  </span>
                </span>
                <span
                  className={cn(
                    "inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-[15px] font-semibold tabular-nums tracking-[-0.01em]",
                    today ? "bg-accent-soft text-accent-ink" : "text-ink",
                  )}
                >
                  {format(d, "d")}
                </span>
              </button>
            );
          })}
        </motion.div>

        <motion.div
          key={`a-${rangeKey}`}
          {...slide}
          className="grid border-y border-rule"
          style={cols}
        >
          <div className="flex flex-col items-end gap-0.5 pr-1.5 pt-1.5">
            <span className="text-[11px] text-faint">Tasks</span>
            {maxAllDay > cap || expanded ? (
              <button
                type="button"
                aria-label={expanded ? "Show fewer tasks" : "Show all tasks"}
                onClick={() => setExpanded((v) => !v)}
                className="inline-flex size-5 items-center justify-center rounded-[5px] text-faint transition-colors hover:bg-hover hover:text-ink"
              >
                <CaretDown
                  size={11}
                  className={cn(
                    "transition-transform duration-200",
                    expanded && "rotate-180",
                  )}
                />
              </button>
            ) : null}
          </div>
          {days.map((d) => (
            <AllDayCell
              key={d.toISOString()}
              day={d}
              list={allDay.get(dayKey(d)) ?? []}
              cap={cap}
              onOpen={onOpen}
              onDrop={onDrop}
              onCreate={onCreate}
            />
          ))}
        </motion.div>
      </div>

      <motion.div
        key={`b-${rangeKey}`}
        {...slide}
        className="relative grid min-h-full"
        style={{ ...cols, height: hours * hourH }}
      >
        {/* Hour labels */}
        <div className="relative">
          {Array.from({ length: hours }, (_, h) =>
            h === 0 ? null : (
              <span
                key={h}
                className="absolute right-1.5 -translate-y-1/2 text-[11px] tabular-nums text-faint"
                style={{ top: h * hourH }}
              >
                {timeLabel(start + h * 60)}
              </span>
            ),
          )}
          {showNow && (
            <span
              className="absolute right-1 z-10 -translate-y-1/2 rounded-[4px] bg-bg px-0.5 text-[11px] font-semibold tabular-nums text-accent-ink"
              style={{ top: nowTop }}
            >
              {timeLabel(nowMin)}
            </span>
          )}
        </div>

        {days.map((d) => (
          <DayColumn
            key={d.toISOString()}
            day={d}
            placed={timed.get(dayKey(d)) ?? []}
            start={start}
            end={end}
            hourH={hourH}
            nowMin={nowMin}
            onOpen={onOpen}
            onCreate={onCreate}
            onDrop={onDrop}
            onResize={onResize}
            single={single}
          />
        ))}

        {showNow && (
          <div
            aria-hidden
            className="pointer-events-none absolute right-0 z-[5] h-px bg-accent/40"
            style={{ top: nowTop, left: gutter }}
          />
        )}
      </motion.div>
    </div>
  );
}

function AllDayCell({
  day,
  list,
  cap,
  onOpen,
  onDrop,
  onCreate,
}: {
  day: Date;
  list: CalItem[];
  cap: number;
  onOpen: OpenFn;
  onDrop?: DropFn;
  onCreate: (d: Date) => void;
}) {
  const key = dayKey(day);
  const over = useDrag(
    (s) =>
      s.item !== null && s.over?.day === key && s.over.minutes === undefined,
  );
  const shown = list.length > cap ? list.slice(0, cap - 1) : list;
  const extra = list.length - shown.length;
  return (
    <div
      data-drop-day={key}
      className={cn(
        "flex min-h-[34px] min-w-0 flex-col gap-px border-l border-rule p-1 transition-colors",
        isWeekend(day) && "bg-hover-soft/60",
        isToday(day) && "bg-accent-soft/25",
        over && "bg-accent-soft/60",
      )}
    >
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
              className="h-[22px] rounded-[6px] px-1.5 text-left text-[12px] font-medium text-faint transition-colors hover:bg-hover hover:text-ink-2"
            >
              {extra} more
            </button>
          </PopoverTrigger>
          <DayList day={day} list={list} onOpen={onOpen} onCreate={onCreate} />
        </Popover>
      )}
    </div>
  );
}

function DayColumn({
  day,
  placed,
  start,
  end,
  hourH,
  nowMin,
  onOpen,
  onCreate,
  onDrop,
  onResize,
  single,
}: {
  day: Date;
  placed: Placed[];
  start: number;
  end: number;
  hourH: number;
  nowMin: number;
  onOpen: OpenFn;
  onCreate: (d: Date, m?: number) => void;
  onDrop?: DropFn;
  onResize?: (item: TimedItem, minutes: number) => void;
  single: boolean;
}) {
  const key = dayKey(day);
  const today = isToday(day);
  const hours = (end - start) / 60;
  const dragged = useDrag((s) => s.item);
  const overMin = useDrag((s) =>
    s.item && s.over?.day === key ? (s.over.minutes ?? -1) : null,
  );
  const [hover, setHover] = useState<number | null>(null);
  const toY = (m: number) => ((m - start) / 60) * hourH;
  const slotAt = (clientY: number, el: HTMLElement) => {
    const y = clientY - el.getBoundingClientRect().top;
    return Math.max(
      start,
      Math.min(end - 30, start + Math.floor(y / (hourH / 2)) * 30),
    );
  };

  const previewDur =
    dragged && isTimed(dragged) ? dragged.endMin - dragged.startMin : 60;

  return (
    <div
      data-drop-day={key}
      data-drop-start={start}
      data-drop-end={end}
      data-drop-hour={hourH}
      onPointerMove={(e) => {
        if (e.pointerType !== "mouse" || dragged) return;
        if (e.target !== e.currentTarget) return setHover(null);
        const m = slotAt(e.clientY, e.currentTarget);
        if (m !== hover) setHover(m);
      }}
      onPointerLeave={() => setHover(null)}
      onClick={(e) => {
        if (dragJustEnded()) return;
        onCreate(day, slotAt(e.clientY, e.currentTarget));
      }}
      className={cn(
        "relative min-w-0 border-l border-rule transition-colors",
        isWeekend(day) && "bg-hover-soft/60",
        today && "bg-accent-soft/20",
        overMin === -1 && "bg-accent-soft/50",
      )}
    >
      {/* Hour and half-hour lines */}
      {Array.from({ length: hours }, (_, h) => (
        <div
          key={h}
          aria-hidden
          className="pointer-events-none absolute inset-x-0"
          style={{ top: h * hourH, height: hourH }}
        >
          {h > 0 && <div className="h-px bg-rule" />}
          <div
            className="absolute inset-x-0 h-px bg-rule opacity-40"
            style={{ top: hourH / 2 }}
          />
        </div>
      ))}

      {hover !== null && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-1 z-[1] flex items-start rounded-[6px] bg-hover px-1.5 pt-0.5 text-[11px] tabular-nums text-muted"
          style={{ top: toY(hover) + 1, height: hourH - 2 }}
        >
          {timeLabel(hover)}
        </div>
      )}

      {overMin !== null && overMin >= 0 && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-1 z-[3] rounded-[6px] bg-accent-soft/70 px-1.5 pt-0.5 text-[11px] font-medium tabular-nums text-accent-ink transition-[top] duration-100"
          style={{
            top: toY(overMin) + 1,
            height: Math.max(18, (previewDur / 60) * hourH - 2),
          }}
        >
          {timeLabel(overMin)} – {timeLabel(overMin + previewDur)}
        </div>
      )}

      {placed.map((p) => (
        <TimedBlock
          key={p.item.id}
          p={p}
          toY={toY}
          onOpen={onOpen}
          onDrop={onDrop}
          onResize={onResize}
          past={today ? p.item.endMin <= nowMin : false}
          wide={single}
        />
      ))}

      {today && nowMin >= start && nowMin <= end && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 z-[6]"
          style={{ top: toY(nowMin) }}
        >
          <div className="absolute -left-[4px] -top-[4px] size-[9px] rounded-full bg-accent" />
          <div className="h-[2px] -translate-y-1/2 bg-accent" />
        </div>
      )}
    </div>
  );
}

function TimedBlock({
  p,
  toY,
  onOpen,
  onDrop,
  onResize,
  past,
  wide,
}: {
  p: Placed;
  toY: (m: number) => number;
  onOpen: OpenFn;
  onDrop?: DropFn;
  onResize?: (item: TimedItem, minutes: number) => void;
  past: boolean;
  wide: boolean;
}) {
  const { item, col, cols, top } = p;
  // While its bottom edge is dragged, where it would end.
  const [stretch, setStretch] = useState<number | null>(null);
  const [resized, setResized] = useState(false);
  const bottom = stretch ?? p.bottom;
  const canResize =
    !!onResize && (item.kind === "task" || (item.kind === "event" && !item.event.external));
  const resize = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const hourH = toY(60) - toY(0);
    const y0 = e.clientY;
    let end = item.endMin;
    const move = (ev: PointerEvent) => {
      const m = Math.round((item.endMin + ((ev.clientY - y0) / hourH) * 60) / 15) * 15;
      end = Math.max(item.startMin + 15, Math.min(24 * 60, m));
      setStretch(end);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      document.body.style.removeProperty("cursor");
      setResized(true);
      setTimeout(() => setResized(false), 0);
      if (end !== item.endMin) onResize?.(item, end - item.startMin);
      // Hold the new length until the saved one comes back.
      setTimeout(() => setStretch(null), 600);
    };
    document.body.style.cursor = "ns-resize";
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const key = landKey(item);
  const lifted = useDrag((s) => s.phase === "drag" && s.item?.id === item.id);
  const landing = useDrag((s) => s.phase === "drop" && s.landed === key);
  const height = Math.max(20, toY(bottom) - toY(top) - 2);
  const run = item.kind === "run";
  const roomy = height >= 38;
  const loc = item.kind === "event" ? item.event.location : undefined;
  const link = loc && /^https?:\/\//.test(loc);
  const canDrag = !!onDrop && (item.kind === "task" || (item.kind === "event" && !item.event.external));
  const task = item.kind === "task";

  return (
    <motion.button
      type="button"
      data-chip={key}
      aria-label={`${task ? `${item.task.key} ` : ""}${item.title}, ${stretch === null ? `${item.time} to ${item.end}` : `until ${timeLabel(bottom)}`}`}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{
        opacity: landing ? 0 : lifted ? 0.35 : past ? 0.6 : 1,
        scale: 1,
      }}
      transition={springSoft}
      {...(canDrag ? dragSource(item, onDrop) : {})}
      onClick={(e) => {
        e.stopPropagation();
        if (dragJustEnded() || resized) return;
        onOpen(item, e.currentTarget);
      }}
      className={cn(
        "group/block absolute z-[2] flex select-none flex-col overflow-hidden rounded-[6px] py-[3px] pl-2 pr-1 text-left outline-offset-1 transition-[filter] hover:z-[4] hover:brightness-[0.97] dark:hover:brightness-125",
        canDrag && "cursor-grab active:cursor-grabbing",
      )}
      style={{
        top: toY(top) + 1,
        height,
        left: `calc(${(col / cols) * 100}% + 2px)`,
        width: `calc(${100 / cols}% - ${cols > 1 ? 3 : 5}px)`,
        background: tint(item.color, run ? 6 : 14),
      }}
    >
      <span
        aria-hidden
        className="absolute inset-y-[3px] left-[3px] w-[3px] rounded-full"
        style={{ background: item.color, opacity: run ? 0.45 : 1 }}
      />
      <span className="flex min-w-0 items-center gap-1 pl-1 text-[12px] leading-[16px]">
        {run && <AgentMark size={11} />}
        <span
          className={cn(
            "truncate font-medium",
            run ? "text-muted" : "text-ink",
          )}
        >
          {item.title}
        </span>
        {!roomy && (
          <span className="shrink-0 text-[11px] tabular-nums text-muted">
            {item.time}
          </span>
        )}
      </span>
      {roomy && (
        <span className="truncate pl-1 text-[11px] leading-[15px] tabular-nums text-muted">
          {item.time} – {stretch === null ? item.end : timeLabel(bottom)}
          {run && wide ? ` · ${item.agent}` : ""}
          {task && wide ? ` · ${item.task.key}` : ""}
        </span>
      )}
      {height >= 60 && loc && (
        <span className="flex min-w-0 items-center gap-1 pl-1 text-[11px] leading-[15px] text-faint">
          {link ? <VideoCamera size={11} /> : <MapPin size={11} />}
          <span className="truncate">{link ? "Video call" : loc}</span>
        </span>
      )}
      {height >= 76 &&
        wide &&
        item.kind === "event" &&
        item.event.guests.length > 0 && (
          <span className="truncate pl-1 text-[11px] leading-[15px] text-faint">
            {item.event.guests.join(", ")}
          </span>
        )}
      {canResize && (
        <span
          aria-hidden
          onPointerDown={resize}
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-x-1 bottom-0 h-[6px] cursor-ns-resize rounded-full opacity-0 transition-opacity group-hover/block:opacity-100"
        >
          <span className="mx-auto mt-[2px] block h-[2px] w-5 rounded-full" style={{ background: item.color }} />
        </span>
      )}
    </motion.button>
  );
}

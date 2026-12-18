"use client";

import { format, isToday } from "date-fns";
import { dayKey, isTimed, timeLabel, type CalItem } from "@/lib/calendar-data";
import { cn } from "@/lib/utils";
import { ItemChip, type OpenFn } from "./item-chip";
import { useNow } from "./use-now";

const WORK_START = 9 * 60;
const WORK_END = 18 * 60;

/** Day view side rail: what's due, how full the day is, and what's next. */
export function DayRail({ day, items, onOpen, className }: { day: Date; items: CalItem[]; onOpen: OpenFn; className?: string }) {
  const now = useNow();
  const list = items.filter((i) => dayKey(i.date) === dayKey(day));
  const due = list.filter((i) => i.kind === "task" && !isTimed(i));
  const timed = list.filter(isTimed).sort((a, b) => a.startMin - b.startMin);
  const meetings = timed.filter((i) => i.kind === "event");

  // Booked minutes inside working hours, overlaps counted once.
  let booked = 0;
  let edge = WORK_START;
  for (const m of meetings) {
    const s = Math.max(edge, m.startMin, WORK_START);
    const e = Math.min(m.endMin, WORK_END);
    if (e > s) booked += e - s;
    edge = Math.max(edge, Math.min(m.endMin, WORK_END));
  }
  const total = WORK_END - WORK_START;
  const pct = Math.round((booked / total) * 100);

  const nowMin = now ? new Date(now).getHours() * 60 + new Date(now).getMinutes() : -1;
  const next = isToday(day) && now ? timed.find((i) => i.endMin > nowMin) : undefined;

  return (
    <aside aria-label={`${format(day, "EEEE")} summary`} className={cn("flex-col gap-6 overflow-y-auto pt-1", className)}>
      <section className="flex flex-col gap-2">
        <h3 className="text-[11px] font-medium text-faint">Working hours</h3>
        <div className="flex items-baseline gap-1.5">
          <span className="text-[20px] font-semibold tabular-nums tracking-[-0.02em]">{hm(total - booked)}</span>
          <span className="text-[12px] text-faint">free of {hm(total)}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-track">
          <div className="h-full rounded-full bg-accent transition-[width] duration-500" style={{ width: `${pct}%` }} />
        </div>
        <p className="text-[12px] text-faint">
          {meetings.length} {meetings.length === 1 ? "meeting" : "meetings"} · {hm(booked)} booked
        </p>
      </section>

      {next && (
        <section className="flex flex-col gap-1">
          <h3 className="text-[11px] font-medium text-faint">{next.startMin <= nowMin ? "Happening now" : `Next, in ${hm(next.startMin - nowMin)}`}</h3>
          <div className="-mx-1.5">
            <ItemChip item={next} onOpen={onOpen} />
          </div>
        </section>
      )}

      <section className="flex flex-col gap-1">
        <h3 className="text-[11px] font-medium text-faint">Due {isToday(day) ? "today" : format(day, "EEE, MMM d")}</h3>
        {due.length === 0 ? (
          <p className="text-[12px] text-faint">No tasks due.</p>
        ) : (
          <div className="-mx-1.5 flex flex-col">
            {due.map((i) => (
              <ItemChip key={i.id} item={i} onOpen={onOpen} />
            ))}
          </div>
        )}
      </section>

      {timed.length > 0 && (
        <section className="flex flex-col gap-1">
          <h3 className="text-[11px] font-medium text-faint">Schedule</h3>
          <ol className="flex flex-col">
            {timed.map((i) => (
              <li key={i.id} className={cn("flex items-center gap-2 py-1 text-[12px]", nowMin > 0 && isToday(day) && i.endMin <= nowMin && "opacity-50")}>
                <span className="w-9 shrink-0 tabular-nums text-faint">{timeLabel(i.startMin)}</span>
                <span className="size-1.5 shrink-0 rounded-full" style={{ background: i.kind === "run" ? "var(--accent)" : i.color }} />
                <span className="truncate text-ink-2">{i.title}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </aside>
  );
}

function hm(m: number) {
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (!h) return `${r}m`;
  return r ? `${h}h ${r}m` : `${h}h`;
}

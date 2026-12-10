"use client";

import { useProjects } from "@/hooks/api/use-projects";
import { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  isWithinInterval,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import {
  CaretLeft,
  CaretRight,
  Check,
  MagnifyingGlass,
  X,
} from "@/components/ui/icons";
import { Switch } from "@/components/ui/switch";
import { useProjectColors } from "@/lib/project-colors";
import { dayKey, useMyCalendar, type CalItem } from "@/lib/calendar-data";
import { springSoft } from "@/lib/motion";
import { cn } from "@/lib/utils";
import {
  NO_PROJECT,
  rangeOf,
  useCalendarUi,
  WEEK,
  type CalView,
} from "./calendar-store";

const label = "px-2 pb-1 text-[11px] font-medium text-faint";

/** Mini month, search, project filters and display toggles. Same content in the desktop panel and the phone sheet. */
export function SidePanel({
  cursor,
  view,
  items,
  visible,
  onPick,
}: {
  cursor: Date;
  view: CalView;
  items: CalItem[];
  visible: CalItem[];
  onPick: (d: Date) => void;
}) {
  const ui = useCalendarUi();
  const myCal = useMyCalendar();
  const colors = useProjectColors((s) => s.colors);
  const loaded = useProjects().projects;
  const range = rangeOf(view, cursor, ui.weekends);

  const counts: Record<string, number> = {};
  for (const i of items) {
    if (!isWithinInterval(i.date, range)) continue;
    const k = i.projectId ?? NO_PROJECT;
    counts[k] = (counts[k] ?? 0) + 1;
  }

  const projects = [
    ...loaded.map((p) => ({
      id: p.id,
      name: p.name,
      color: colors[p.id] ?? p.color,
    })),
    { id: NO_PROJECT, name: "No project", color: "var(--faint)" },
  ];
  const allIds = projects.map((p) => p.id);
  const anyHidden = Object.keys(ui.hidden).length > 0;

  return (
    <div className="flex flex-col gap-5">
      <MiniMonth
        cursor={cursor}
        view={view}
        weekends={ui.weekends}
        items={visible}
        onPick={onPick}
      />

      <label className="flex h-8 items-center gap-2 rounded-[8px] bg-hover-soft px-2 text-muted transition-colors focus-within:bg-hover">
        <MagnifyingGlass size={14} className="shrink-0" />
        <input
          value={ui.query}
          onChange={(e) => ui.set({ query: e.target.value })}
          placeholder="Search calendar"
          aria-label="Search calendar"
          className="min-w-0 flex-1 bg-transparent text-[13px] text-ink outline-none placeholder:text-faint"
        />
        {ui.query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => ui.set({ query: "" })}
            className="inline-flex size-5 items-center justify-center rounded-[5px] hover:bg-selected hover:text-ink"
          >
            <X size={11} />
          </button>
        )}
      </label>

      <section>
        <div className="flex items-center pr-1">
          <h3 className={cn(label, "flex-1")}>Projects</h3>
          {anyHidden && (
            <button
              type="button"
              onClick={ui.showAllProjects}
              className="pb-1 text-[11px] font-medium text-faint transition-colors hover:text-ink-2"
            >
              Show all
            </button>
          )}
        </div>
        <ul className="flex flex-col">
          {projects.map((p) => {
            const on = !ui.hidden[p.id];
            return (
              <li key={p.id} className="group/row relative flex items-center">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={on}
                  onClick={() => ui.toggleProject(p.id)}
                  className="flex h-8 min-w-0 flex-1 items-center gap-2.5 rounded-[8px] px-2 text-left transition-colors hover:bg-hover"
                >
                  <Box on={on} color={p.color} />
                  <span
                    className={cn(
                      "min-w-0 flex-1 truncate transition-colors",
                      on ? "text-ink-2" : "text-faint",
                    )}
                  >
                    {p.name}
                  </span>
                  <span className="text-[11px] tabular-nums text-faint transition-opacity group-hover/row:opacity-0">
                    {counts[p.id] ?? ""}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => ui.soloProject(p.id, allIds)}
                  className="absolute right-1 rounded-[6px] px-1.5 py-0.5 text-[11px] font-medium text-muted opacity-0 transition-opacity hover:bg-selected hover:text-ink focus-visible:opacity-100 group-hover/row:opacity-100"
                >
                  Only
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h3 className={label}>Show</h3>
        <Toggle
          label="Tasks"
          hint="Due dates"
          checked={ui.showTasks}
          onChange={(v) => ui.set({ showTasks: v })}
        />
        <Toggle
          label="Meetings"
          checked={ui.showMeetings}
          onChange={(v) => ui.set({ showMeetings: v })}
        />
        <Toggle
          label="Agent runs"
          checked={ui.showRuns}
          onChange={(v) => ui.set({ showRuns: v })}
        />
        {myCal.data?.sources.length ? (
          <Toggle
            label="Calendar"
            hint={
              myCal.data.sources
                .map((s) => (s === "microsoft" ? "Outlook" : "Google"))
                .join(" and ") + " · only you see it"
            }
            checked={ui.showMyCalendar}
            onChange={(v) => ui.set({ showMyCalendar: v })}
          />
        ) : null}
        <Toggle
          label="Mine"
          hint="Yours and ones you're in"
          checked={ui.onlyMine}
          onChange={(v) => ui.set({ onlyMine: v })}
        />
      </section>

      <section>
        <h3 className={label}>Layout</h3>
        <Toggle
          label="Weekends"
          checked={ui.weekends}
          onChange={(v) => ui.set({ weekends: v })}
        />
        <Toggle
          label="Week numbers"
          checked={ui.weekNumbers}
          onChange={(v) => ui.set({ weekNumbers: v })}
        />
      </section>

      {myCal.data?.problems.map((p) => (
        <p key={p} className="px-2 text-[11px] leading-relaxed text-warn-ink">
          {p}
        </p>
      ))}
      {!myCal.data?.sources.length && (
        <p className="px-2 text-[11px] leading-relaxed text-faint">
          Connect Google Calendar or Microsoft 365 in{" "}
          <Link
            href="/settings/connections"
            className="text-muted underline-offset-2 hover:text-ink hover:underline"
          >
            Settings
          </Link>{" "}
          to see your own events here. Only you see them.
        </p>
      )}
    </div>
  );
}

function Box({ on, color }: { on: boolean; color: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "inline-flex size-3.5 shrink-0 items-center justify-center rounded-[4px] transition-colors duration-150",
        !on && "bg-track",
      )}
      style={on ? { background: color } : undefined}
    >
      <AnimatePresence initial={false}>
        {on && (
          <motion.span
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.4, opacity: 0 }}
            transition={{ type: "spring", stiffness: 700, damping: 30 }}
            className="inline-flex text-white"
          >
            <Check size={10} />
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

function Toggle({
  label,
  hint,
  icon,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  icon?: React.ReactNode;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex h-8 cursor-pointer items-center gap-2 rounded-[8px] px-2 transition-colors hover:bg-hover">
      {icon}
      <span className="text-ink-2">{label}</span>
      {hint && <span className="truncate text-[11px] text-faint">{hint}</span>}
      <span className="flex-1" />
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </label>
  );
}

function MiniMonth({
  cursor,
  view,
  weekends,
  items,
  onPick,
}: {
  cursor: Date;
  view: CalView;
  weekends: boolean;
  items: CalItem[];
  onPick: (d: Date) => void;
}) {
  const [shown, setShown] = useState(() => startOfMonth(cursor));
  const [dir, setDir] = useState(0);
  const [seen, setSeen] = useState(cursor.getTime());
  // Follow the main calendar when it moves to another month.
  if (seen !== cursor.getTime()) {
    setSeen(cursor.getTime());
    if (!isSameMonth(cursor, shown)) {
      setDir(cursor > shown ? 1 : -1);
      setShown(startOfMonth(cursor));
    }
  }
  const go = (n: number) => {
    setDir(n);
    setShown((m) => addMonths(m, n));
  };

  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(shown), WEEK),
    end: endOfWeek(endOfMonth(shown), WEEK),
  });
  const range = rangeOf(view === "agenda" ? "day" : view, cursor, weekends);
  const busy = useMemo(
    () => new Set(items.map((i) => dayKey(i.date))),
    [items],
  );

  return (
    <div className="px-1">
      <div className="mb-1 flex items-center pl-1">
        <span className="flex-1 text-[13px] font-semibold">
          {format(shown, "MMMM yyyy")}
        </span>
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => go(-1)}
          className="inline-flex size-6 items-center justify-center rounded-[6px] text-muted transition-colors hover:bg-hover hover:text-ink"
        >
          <CaretLeft size={12} />
        </button>
        <button
          type="button"
          aria-label="Next month"
          onClick={() => go(1)}
          className="inline-flex size-6 items-center justify-center rounded-[6px] text-muted transition-colors hover:bg-hover hover:text-ink"
        >
          <CaretRight size={12} />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-faint">
        {["M", "T", "W", "T", "F", "S", "S"].map((d, i) => (
          <span key={i} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div className="overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={shown.toISOString()}
            initial={{ opacity: 0, x: dir * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -24 }}
            transition={springSoft}
            className="grid grid-cols-7 gap-y-px"
          >
            {days.map((d, i) => {
              const inRange =
                view !== "month" &&
                view !== "day" &&
                isWithinInterval(d, range);
              const sel = view === "day" ? isSameDay(d, cursor) : false;
              const col = i % 7;
              const prevIn =
                col > 0 && inRange && isWithinInterval(days[i - 1]!, range);
              const nextIn =
                col < 6 &&
                inRange &&
                i + 1 < days.length &&
                isWithinInterval(days[i + 1]!, range);
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  onClick={() => onPick(d)}
                  aria-label={format(d, "EEEE, MMMM d")}
                  className={cn(
                    "relative flex h-8 flex-col items-center justify-center text-[12px] tabular-nums transition-colors",
                    inRange ? "bg-hover" : "rounded-[8px] hover:bg-hover",
                    inRange && !prevIn && "rounded-l-[8px]",
                    inRange && !nextIn && "rounded-r-[8px]",
                    !isSameMonth(d, shown) && "text-ghost",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex size-6 items-center justify-center rounded-full",
                      isToday(d) &&
                        "bg-accent-soft font-semibold text-accent-ink",
                      sel &&
                        !isToday(d) &&
                        "bg-selected font-semibold text-ink",
                      sel && isToday(d) && "ring-2 ring-accent/40",
                    )}
                  >
                    {format(d, "d")}
                  </span>
                  <span
                    aria-hidden
                    className={cn(
                      "absolute bottom-[3px] size-[3px] rounded-full bg-faint transition-opacity",
                      busy.has(dayKey(d)) && !isToday(d)
                        ? "opacity-70"
                        : "opacity-0",
                    )}
                  />
                </button>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

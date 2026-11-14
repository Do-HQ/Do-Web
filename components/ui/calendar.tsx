"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { CaretLeft, CaretRight } from "@/components/ui/icons";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { cn } from "@/lib/utils";

/** Compact month calendar with quick picks. Lightweight; no extra library. */
export function Calendar({ value, onChange }: { value?: Date; onChange: (d: Date) => void }) {
  const [month, setMonth] = useState(() => startOfMonth(value ?? new Date()));
  const [dir, setDir] = useState(0);
  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month)), end: endOfWeek(endOfMonth(month)) });
  const go = (n: number) => {
    setDir(n);
    setMonth((m) => addMonths(m, n));
  };
  const today = new Date();
  const quick = [
    { label: "Today", d: today },
    { label: "Tomorrow", d: addDays(today, 1) },
    { label: "Next week", d: addDays(today, 7) },
  ];

  return (
    <div className="w-[252px] p-1">
      <div className="mb-2 flex gap-1">
        {quick.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => onChange(q.d)}
            className="h-7 flex-1 rounded-md text-[12px] font-medium text-ink-2 transition-colors hover:bg-float-item"
          >
            {q.label}
          </button>
        ))}
      </div>
      <div className="mb-1 flex items-center justify-between px-1">
        <span className="font-medium">{format(month, "MMMM yyyy")}</span>
        <span className="flex">
          <button type="button" aria-label="Previous month" onClick={() => go(-1)} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-float-item">
            <CaretLeft size={13} />
          </button>
          <button type="button" aria-label="Next month" onClick={() => go(1)} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-float-item">
            <CaretRight size={13} />
          </button>
        </span>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-faint">
        {["S", "M", "T", "W", "T", "F", "S"].map((d, i) => (
          <span key={i} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div className="overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={month.toISOString()}
            custom={dir}
            initial={{ opacity: 0, x: dir * 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -24 }}
            transition={{ duration: 0.2 }}
            className="grid grid-cols-7 gap-y-0.5"
          >
            {days.map((d) => {
              const sel = value && isSameDay(d, value);
              return (
                <button
                  key={d.toISOString()}
                  type="button"
                  onClick={() => onChange(d)}
                  className={cn(
                    "mx-auto inline-flex size-8 items-center justify-center rounded-lg text-[12px] transition-colors",
                    !isSameMonth(d, month) && "text-ghost",
                    isToday(d) && !sel && "font-semibold text-accent-ink",
                    sel ? "bg-accent-soft font-semibold text-accent-ink" : "hover:bg-float-item",
                  )}
                >
                  {format(d, "d")}
                </button>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Our dues are short labels like "Dec 4". */
export function parseDue(due?: string): Date | undefined {
  if (!due || due === "—") return undefined;
  const d = new Date(`${due} ${new Date().getFullYear()}`);
  return Number.isNaN(d.getTime()) ? undefined : d;
}
export const formatDue = (d: Date) => format(d, "MMM d");

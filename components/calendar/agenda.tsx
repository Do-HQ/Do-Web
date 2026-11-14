"use client";

import { useMemo } from "react";
import { motion } from "motion/react";
import { addDays, format, isToday, isTomorrow, isYesterday } from "date-fns";
import { dayKey, projectsNow, type CalItem } from "@/lib/calendar-data";
import { CalendarBlank, MapPin, Plus, Repeat, VideoCamera } from "@/components/ui/icons";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { StatusIcon, STATUS_LABEL } from "@/components/ui/status";
import { Button } from "@/components/ui/button";
import { rise, springSoft, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { AGENDA_DAYS } from "./calendar-store";
import { tint, type OpenFn } from "./item-chip";
import { useNow } from "./use-now";

const projectName = (id?: string) => (id ? projectsNow().find((p) => p.id === id)?.name : undefined) ?? "Workspace";

function dayName(d: Date) {
  if (isToday(d)) return "Today";
  if (isTomorrow(d)) return "Tomorrow";
  if (isYesterday(d)) return "Yesterday";
  return format(d, "EEEE");
}

/** Items grouped by day with sticky day headers. Today always shows, even when it's empty. */
export function Agenda({ from, items, onOpen, onCreate, rangeKey, dir }: { from: Date; items: CalItem[]; onOpen: OpenFn; onCreate: (d: Date) => void; rangeKey: string; dir: number }) {
  const groups = useMemo(() => {
    const out: { day: Date; list: CalItem[] }[] = [];
    for (let n = 0; n < AGENDA_DAYS; n++) {
      const day = addDays(from, n);
      const k = dayKey(day);
      const list = items.filter((i) => dayKey(i.date) === k);
      if (list.length || isToday(day)) out.push({ day, list });
    }
    return out;
  }, [from, items]);

  const hasAny = groups.some((g) => g.list.length > 0);

  return (
    <motion.div key={rangeKey} initial={{ opacity: 0, x: dir * 32 }} animate={{ opacity: 1, x: 0 }} transition={springSoft} className="flex flex-col">
      {!hasAny ? (
        <div className="flex flex-col items-start gap-3 py-16 sm:items-center sm:text-center">
          <span className="inline-flex size-10 items-center justify-center rounded-[12px] bg-hover-soft text-faint">
            <CalendarBlank size={20} />
          </span>
          <div>
            <p className="font-medium text-ink">Nothing scheduled</p>
            <p className="mt-0.5 text-[12px] text-faint">
              {format(from, "MMM d")} to {format(addDays(from, AGENDA_DAYS - 1), "MMM d")} is clear. Try another range, or loosen the filters.
            </p>
          </div>
          <Button variant="accent" size="sm" onClick={() => onCreate(from)}>
            <Plus size={13} />
            New event
          </Button>
        </div>
      ) : (
        <motion.div variants={stagger(0.03)} initial="hidden" animate="show" className="flex flex-col">
          {groups.map(({ day, list }) => (
            <motion.section key={day.toISOString()} variants={rise} aria-label={format(day, "EEEE, MMMM d")} className="flex flex-col">
              <header className="sticky top-12 z-10 -mx-1 flex items-baseline gap-2 bg-bg/90 px-1 pb-1.5 pt-4 backdrop-blur md:top-0">
                <span className={cn("text-[15px] font-semibold tabular-nums tracking-[-0.01em]", isToday(day) ? "text-accent-ink" : "text-ink")}>{format(day, "d")}</span>
                <span className={cn("text-[13px] font-medium", isToday(day) ? "text-accent-ink" : "text-ink-2")}>{dayName(day)}</span>
                <span className="text-[12px] text-faint">{format(day, "MMMM")}</span>
                <span className="flex-1" />
                <span className="text-[11px] tabular-nums text-faint">{list.length ? `${list.length} ${list.length === 1 ? "item" : "items"}` : ""}</span>
              </header>
              <div className="flex flex-col border-t border-rule pt-1">
                {list.length === 0 ? (
                  <button type="button" onClick={() => onCreate(day)} className="flex h-9 items-center gap-2 rounded-[8px] px-2 text-left text-faint transition-colors hover:bg-hover hover:text-ink-2">
                    <Plus size={13} />
                    Nothing yet today. Add an event
                  </button>
                ) : (
                  list.map((i) => <AgendaRow key={i.id} item={i} onOpen={onOpen} />)
                )}
              </div>
            </motion.section>
          ))}
        </motion.div>
      )}
    </motion.div>
  );
}

function AgendaRow({ item, onOpen }: { item: CalItem; onOpen: OpenFn }) {
  const now = useNow();
  const done = item.kind === "task" && item.task.status === "done";
  const past =
    !!now && item.kind !== "task" && isToday(item.date) && item.endMin <= new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const live =
    !!now && item.kind !== "task" && isToday(item.date) && !past && item.startMin <= new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const loc = item.kind === "event" ? item.event.location : undefined;
  const link = !!loc && /^https?:\/\//.test(loc);

  return (
    <button
      type="button"
      onClick={(e) => onOpen(item, e.currentTarget)}
      className={cn("group flex min-h-11 w-full min-w-0 items-center gap-3 rounded-[8px] px-2 py-1.5 text-left transition-colors hover:bg-hover", past && "opacity-60")}
    >
      <span className="w-[74px] shrink-0 text-[12px] tabular-nums text-muted sm:w-[92px]">
        {item.kind === "task" ? (
          <span className="text-faint">Due</span>
        ) : (
          <>
            <span className={cn("text-ink-2", live && "font-semibold text-accent-ink")}>{item.time}</span>
            <span className="hidden text-faint sm:inline"> – {item.end}</span>
          </>
        )}
      </span>

      {item.kind === "task" ? (
        <StatusIcon status={item.task.status} size={13} />
      ) : item.kind === "run" ? (
        <AgentMark size={13} />
      ) : (
        <span aria-hidden className="h-7 w-[3px] shrink-0 rounded-full" style={{ background: item.color }} />
      )}

      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn("truncate", done ? "text-faint line-through" : item.kind === "run" ? "text-ink-2" : "font-medium text-ink")}>{item.title}</span>
        <span className="flex min-w-0 items-center gap-1.5 truncate text-[12px] text-faint">
          {item.kind === "task" && (
            <>
              <span>{item.task.key}</span>
              <span aria-hidden>·</span>
              <span>{STATUS_LABEL[item.task.status]}</span>
              {item.task.owner.kind !== "pending" && (
                <>
                  <span aria-hidden>·</span>
                  <span className="truncate">{item.task.owner.name}</span>
                </>
              )}
            </>
          )}
          {item.kind === "run" && <span className="truncate">{item.agent} · scheduled run</span>}
          {item.kind === "event" && (
            <>
              {item.event.repeat && <Repeat size={11} className="shrink-0" />}
              {loc ? (
                <span className="inline-flex min-w-0 items-center gap-1">
                  {link ? <VideoCamera size={11} className="shrink-0" /> : <MapPin size={11} className="shrink-0" />}
                  <span className="truncate">{link ? "Video call" : loc}</span>
                </span>
              ) : (
                <span className="truncate">{item.event.guests.length ? `${item.event.guests.length} ${item.event.guests.length === 1 ? "guest" : "guests"}` : "No guests"}</span>
              )}
            </>
          )}
        </span>
      </span>

      {item.kind === "event" && item.event.guests.length > 0 && (
        <span className="hidden shrink-0 -space-x-1 sm:flex">
          {item.event.guests.slice(0, 3).map((g) =>
            /agent$/i.test(g) ? (
              <span key={g} className="inline-flex size-[18px] items-center justify-center rounded-full bg-bg">
                <AgentMark size={14} />
              </span>
            ) : (
              <PersonAvatar key={g} user={{ name: g }} size={18} className="ring-2 ring-bg" />
            ),
          )}
        </span>
      )}

      <span
        className="hidden shrink-0 items-center gap-1.5 rounded-[6px] px-1.5 py-0.5 text-[11px] text-ink-2 md:inline-flex"
        style={{ background: tint(item.color, 12) }}
      >
        <span className="size-1.5 rounded-full" style={{ background: item.color }} />
        {projectName(item.projectId)}
      </span>
    </button>
  );
}

import { addDays, format, isAfter, setHours, setMinutes, startOfDay } from "date-fns";

export type Freq = "once" | "daily" | "weekdays" | "weekly" | "monthly";
export type Trigger = "schedule" | "event" | "manual";
export type AgentEvent = "task-done" | "file-added" | "approval" | "message";

export type Schedule = {
  trigger: Trigger;
  freq: Freq;
  /** 0 = Sunday … 6 = Saturday (weekly). */
  days: number[];
  /** "HH:mm", 24h. */
  time: string;
  /** "yyyy-MM-dd" (once). */
  date?: string;
  /** 1–31 (monthly). Months without that day run on their last day. */
  monthDay: number;
  event: AgentEvent;
  paused: boolean;
  /** The IANA time zone the times are in (set from your browser when you change the schedule). */
  tz?: string;
};

export const DEFAULT_SCHEDULE: Schedule = {
  trigger: "schedule",
  freq: "weekly",
  days: [1],
  time: "09:00",
  monthDay: 1,
  event: "task-done",
  paused: false,
};

export const EVENT_LABEL: Record<AgentEvent, string> = {
  "task-done": "a task in this project is done",
  "file-added": "a file is added to this page",
  approval: "someone approves a decision",
  message: "someone posts in project chat",
};

export const DAY_SHORT = ["S", "M", "T", "W", "T", "F", "S"];
const DAY_NAME = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function at(day: Date, time: string) {
  const [h, m] = time.split(":").map(Number);
  return setMinutes(setHours(startOfDay(day), h ?? 9), m ?? 0);
}

function fmtTime(time: string) {
  return format(at(new Date(), time), "h:mm a").replace(":00", "");
}

function runsOn(s: Schedule, d: Date) {
  const wd = d.getDay();
  switch (s.freq) {
    case "daily":
      return true;
    case "weekdays":
      return wd >= 1 && wd <= 5;
    case "weekly":
      return s.days.includes(wd);
    case "monthly": {
      const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
      return d.getDate() === Math.min(s.monthDay, last);
    }
    case "once":
      return !!s.date && format(d, "yyyy-MM-dd") === s.date;
  }
}

/** The next `count` run times after `from`. Empty when the agent only runs on demand or on events. */
export function nextRuns(s: Schedule, count = 3, from = new Date()): Date[] {
  if (s.trigger !== "schedule" || s.paused) return [];
  const out: Date[] = [];
  for (let i = 0; i < 400 && out.length < count; i++) {
    const day = addDays(startOfDay(from), i);
    if (!runsOn(s, day)) continue;
    const when = at(day, s.time);
    if (isAfter(when, from)) out.push(when);
    if (s.freq === "once") break;
  }
  return out;
}

/** "Every Monday and Thursday at 9 AM", "Weekdays at 8:30 AM", "When a task in this project is done". */
export function describe(s: Schedule): string {
  if (s.trigger === "manual") return "Only when you run it";
  if (s.trigger === "event") return `When ${EVENT_LABEL[s.event]}`;
  const t = fmtTime(s.time);
  switch (s.freq) {
    case "daily":
      return `Every day at ${t}`;
    case "weekdays":
      return `Weekdays at ${t}`;
    case "weekly": {
      const names = [...s.days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((d) => DAY_NAME[d]!);
      if (names.length === 0) return "Pick at least one day";
      const list = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
      return `Every ${list} at ${t}`;
    }
    case "monthly":
      return `Monthly on the ${ordinal(s.monthDay)} at ${t}`;
    case "once":
      return s.date ? `Once, ${format(at(new Date(`${s.date}T00:00`), s.time), "EEE, MMM d")} at ${t}` : "Pick a date";
  }
}

export function ordinal(n: number) {
  const v = n % 100;
  const suf = v >= 11 && v <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${suf}`;
}

export function relativeRun(d: Date, now = new Date()) {
  const days = Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / 86_400_000);
  const t = format(d, "h:mm a").replace(":00", "");
  if (days === 0) return `Today at ${t}`;
  if (days === 1) return `Tomorrow at ${t}`;
  if (days < 7) return `${format(d, "EEEE")} at ${t}`;
  return `${format(d, "EEE, MMM d")} at ${t}`;
}

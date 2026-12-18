"use client";

import { mentionRanges } from "@/lib/mentions";
import { useDirectoryNames } from "@/lib/directory";
import { MENTION_CLASS } from "./people-picker";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import { taskLookupService } from "@/services";
import type { ApiTaskChip } from "@/lib/api/types";
import { useProjects } from "@/hooks/api/use-projects";
import { cn } from "@/lib/utils";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { PRIORITY_LABEL, PriorityIcon, StatusIcon, statusOf, type Priority } from "@/components/ui/status";
import { CalendarBlank, CaretDown, Check, Kanban, Lightning, MagnifyingGlass, PlusCircle, Sparkle, User, X } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Calendar } from "@/components/ui/calendar";
import { TASK_REF, type Suggestion } from "./model";

/* ---------------- Data ---------------- */

/** The tasks a note refers to, by key, kept fresh while the note is open. */
export function useTaskChips(keys: string[]) {
  const q = useQuery({
    queryKey: ["task-chips", keys.join(",")],
    queryFn: () => taskLookupService.byKeys(keys),
    enabled: keys.length > 0,
    staleTime: 10_000,
    refetchInterval: 20_000,
    placeholderData: (prev) => prev,
  });
  return useMemo(() => new Map((q.data ?? []).map((c) => [c.key.toUpperCase(), c])), [q.data]);
}

/** A project's colour as a soft tint and a readable ink. */
export const tint = (color: string, pct = 14) => `color-mix(in oklab, ${color} ${pct}%, transparent)`;
export const inkOf = (color: string) => `color-mix(in oklab, ${color} 72%, var(--ink))`;

/** The status icon a task shows, with its project's own status icons. */
export function ChipStatus({ chip, size = 12 }: { chip: ApiTaskChip; size?: number }) {
  const projects = useProjects().projects;
  const statuses = projects.find((p) => p.id === chip.projectId)?.statuses;
  const def = statuses ? statusOf({ status: chip.status, statusId: chip.statusId ?? undefined }, statuses) : undefined;
  return <StatusIcon status={chip.status} icon={def?.icon} size={size} />;
}

/* ---------------- Text with references and suggestions ---------------- */

/**
 * A text block as it reads on the page: "#SQ-12" becomes a chip in its
 * project's colour, and lines the AI thinks are tasks get a soft highlight
 * with a small ⊕ before them, like a verse number. Every run of plain text
 * carries `data-at` (its offset in the raw text), so a click can put the
 * caret in the right place.
 */
export function RichText({
  text,
  chips,
  suggestions,
  onChip,
  onSuggestion,
  activeQuote,
}: {
  text: string;
  chips: Map<string, ApiTaskChip>;
  suggestions: Suggestion[];
  onChip: (c: ApiTaskChip) => void;
  onSuggestion?: (s: Suggestion, el: HTMLElement) => void;
  activeQuote?: string | null;
}) {
  useDirectoryNames();
  type Piece = { at: number; end: number; kind: "text" | "chip" | "suggest" | "mention"; key?: string; s?: Suggestion };
  const pieces: Piece[] = [];
  const tasks = [...text.matchAll(TASK_REF)].map((m) => ({ at: m.index!, end: m.index! + m[0].length, key: `SQ-${m[1]}`, kind: "chip" as const }));
  const mentions = mentionRanges(text)
    .filter((m) => !tasks.some((r) => r.at < m.end && m.at < r.end))
    .map((m) => ({ at: m.at, end: m.end, key: m.name, kind: "mention" as const }));
  const refs = [...tasks, ...mentions];
  const marks = suggestions
    .filter((s) => s.start >= 0 && s.end <= text.length && s.start < s.end && text.slice(s.start, s.end) === s.quote)
    .filter((s) => !refs.some((r) => r.at < s.end && s.start < r.end))
    .sort((a, b) => a.start - b.start)
    .filter((s, i, all) => i === 0 || s.start >= all[i - 1]!.end);
  const spans = [...refs, ...marks.map((s) => ({ at: s.start, end: s.end, kind: "suggest" as const, s }))].sort((a, b) => a.at - b.at);
  let at = 0;
  for (const sp of spans) {
    if (sp.at > at) pieces.push({ at, end: sp.at, kind: "text" });
    pieces.push(sp);
    at = sp.end;
  }
  if (at < text.length || !pieces.length) pieces.push({ at, end: text.length, kind: "text" });

  return (
    <>
      {pieces.map((p) => {
        if (p.kind === "text")
          return (
            <span key={p.at} data-at={p.at}>
              {text.slice(p.at, p.end)}
            </span>
          );
        if (p.kind === "mention")
          return (
            <span key={p.at} data-at={p.at} data-len={p.end - p.at} className={MENTION_CLASS}>
              @{p.key}
            </span>
          );
        if (p.kind === "chip") {
          const chip = chips.get(p.key!.toUpperCase());
          return <Chip key={p.at} at={p.at} len={p.end - p.at} raw={text.slice(p.at, p.end)} chip={chip} onOpen={onChip} />;
        }
        const s = p.s!;
        const on = activeQuote === s.quote;
        return (
          <span key={p.at} className="group/sg">
            <button
              type="button"
              data-ui-inline
              aria-label={`Make a task: ${s.title}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => onSuggestion?.(s, e.currentTarget)}
              className={cn(
                "mr-[0.2em] inline-flex translate-y-[-0.08em] items-center justify-center rounded-full align-middle transition-colors duration-200",
                on ? "text-accent" : "text-ghost/70 group-hover/sg:text-accent hover:text-accent",
              )}
              style={{ width: "0.95em", height: "0.95em" }}
            >
              <PlusCircle size={14} className="size-full" />
            </button>
            <span
              data-at={p.at}
              onPointerDown={(e) => {
                if (onSuggestion && e.altKey) e.stopPropagation();
              }}
              className={cn(
                "rounded-[3px] underline decoration-dotted underline-offset-[0.28em] transition-colors duration-200",
                on
                  ? "bg-[color-mix(in_oklab,var(--accent)_16%,transparent)] decoration-accent"
                  : "decoration-[color-mix(in_oklab,var(--accent)_45%,transparent)] group-hover/sg:bg-[color-mix(in_oklab,var(--accent)_9%,transparent)]",
              )}
            >
              {text.slice(p.at, p.end)}
            </span>
          </span>
        );
      })}
    </>
  );
}

/** A chip's look, shared by the page and the editor so a reference reads the same while you type. Same font as the text around it. */
export const CHIP_CLASS =
  "mx-[0.06em] inline-flex max-w-[24ch] items-baseline gap-[0.28em] rounded-[0.35em] px-[0.3em] align-baseline leading-[inherit] transition-[filter] hover:brightness-95 dark:hover:brightness-125";

export function chipStyle(chip?: ApiTaskChip): React.CSSProperties {
  const color = chip?.projectColor || "#8C8C8C";
  return chip ? { background: tint(color), color: inkOf(color) } : { background: "var(--hover-soft)", color: "var(--muted)" };
}

/** What's inside a chip: the task's status icon and title (or the bare key while it loads). */
export function ChipFace({ chip, raw }: { chip?: ApiTaskChip; raw: string }) {
  if (!chip) return <span>{raw}</span>;
  return (
    <>
      <span className="inline-flex translate-y-[0.12em] self-baseline">
        <ChipStatus chip={chip} size={11} />
      </span>
      <span className={cn("truncate", chip.status === "done" && "line-through decoration-1 opacity-70")}>{chip.title}</span>
    </>
  );
}

/** "#SQ-12" on the page: opens the task. */
function Chip({ at, len, raw, chip, onOpen }: { at: number; len: number; raw: string; chip?: ApiTaskChip; onOpen: (c: ApiTaskChip) => void }) {
  return (
    <button
      type="button"
      data-at={at}
      data-len={len}
      title={chip ? `${chip.key} ${chip.title} · ${chip.projectName}` : raw}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => chip && onOpen(chip)}
      className={CHIP_CLASS}
      style={chipStyle(chip)}
    >
      <ChipFace chip={chip} raw={raw} />
    </button>
  );
}

/* ---------------- Live task card ---------------- */

/** A task on the page as a card: project, status, title, owner and dates, kept live. */
export function TaskCardView({ chip, missingKey, selected }: { chip?: ApiTaskChip; missingKey: string; selected: boolean }) {
  if (!chip)
    return (
      <div className={cn("rounded-[14px] bg-hover-soft p-3.5 text-[13px] text-muted", selected && "ring-[1.5px] ring-accent/70")}>
        {missingKey} isn&apos;t a task you can see.
      </div>
    );
  const color = chip.projectColor || "#8C8C8C";
  return (
    <div className={cn("flex flex-col gap-2 rounded-[16px] bg-float p-3.5 transition-colors hover:bg-hover", selected && "ring-[1.5px] ring-accent/70")}>
      <span className="flex items-center gap-1.5 text-[12px] text-muted">
        <span className="size-2 rounded-full" style={{ background: color }} />
        <span className="truncate">{chip.projectName}</span>
        <span className="ml-auto tabular-nums text-faint">{chip.key}</span>
      </span>
      <span className="flex items-start gap-2">
        <span className="mt-[3px]">
          <ChipStatus chip={chip} size={14} />
        </span>
        <span className={cn("text-[14px] font-medium leading-snug text-ink [overflow-wrap:anywhere]", chip.status === "done" && "text-faint line-through")}>{chip.title}</span>
      </span>
      <span className="flex items-center gap-2 text-[12px] text-muted">
        {chip.owner.kind === "agent" ? (
          <AgentMark size={16} agent={{ id: chip.owner.id, name: chip.owner.name ?? "" }} />
        ) : chip.owner.kind === "person" ? (
          <PersonAvatar user={{ id: chip.owner.id, name: chip.owner.name ?? "", avatarVersion: chip.owner.avatarVersion }} size={18} />
        ) : null}
        <span className="truncate">{chip.owner.kind === "none" ? "No one yet" : chip.owner.name}</span>
        {chip.priority > 0 && <PriorityIcon priority={chip.priority as Priority} className="ml-auto" />}
        {chip.due && <span className={cn("tabular-nums text-faint", chip.priority === 0 && "ml-auto")}>{format(parseISO(chip.due), "MMM d")}</span>}
      </span>
    </div>
  );
}

/* ---------------- Picking a task ---------------- */

/** Search the workspace's tasks. Arrow keys move, Enter picks. With `query`, the search is driven from outside (typing after #). */
export function TaskPicker({ query, onPick, onClose, autoFocus = true, className }: { query?: string; onPick: (c: ApiTaskChip) => void; onClose?: () => void; autoFocus?: boolean; className?: string }) {
  const [own, setOwn] = useState("");
  const q = query ?? own;
  const [debounced, setDebounced] = useState(q);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 120);
    return () => clearTimeout(t);
  }, [q]);
  const res = useQuery({ queryKey: ["task-search", debounced], queryFn: () => taskLookupService.search(debounced), placeholderData: (p) => p, staleTime: 15_000 });
  const list = useMemo(() => res.data ?? [], [res.data]);
  // The highlighted row, reset to the top for each new search.
  const [pick, setPick] = useState({ q: debounced, i: 0 });
  const active = pick.q === debounced ? pick.i : 0;
  const setActive = (f: (a: number) => number) => setPick({ q: debounced, i: f(active) });
  const listRef = useRef<HTMLDivElement>(null);

  // Driven from a text box: it forwards these keys here.
  useEffect(() => {
    if (query === undefined) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        setActive((a) => Math.max(0, Math.min(list.length - 1, a + (e.key === "ArrowDown" ? 1 : -1))));
      } else if ((e.key === "Enter" || e.key === "Tab") && list[active]) {
        e.preventDefault();
        e.stopPropagation();
        onPick(list[active]!);
      } else if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        onClose?.();
      }
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, list, active, onPick, onClose]);

  return (
    <div className={cn("flex w-[300px] flex-col overflow-hidden rounded-[14px] bg-float", className)} data-ui data-scrolls>
      {query === undefined && (
        <label className="flex h-10 items-center gap-2 px-3">
          <MagnifyingGlass size={14} className="text-faint" />
          <input
            autoFocus={autoFocus}
            value={own}
            onChange={(e) => setOwn(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => Math.max(0, Math.min(list.length - 1, a + (e.key === "ArrowDown" ? 1 : -1))));
              } else if (e.key === "Enter" && list[active]) {
                e.preventDefault();
                onPick(list[active]!);
              } else if (e.key === "Escape") onClose?.();
            }}
            placeholder="Find a task by name or SQ number…"
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-ghost"
          />
        </label>
      )}
      <div ref={listRef} role="listbox" className="max-h-[260px] overflow-y-auto p-1">
        {list.length === 0 && <p className="px-2.5 py-2 text-[12px] text-faint">{res.isFetching ? "Searching…" : "No tasks match."}</p>}
        {list.map((c, i) => (
          <button
            key={c.id}
            type="button"
            role="option"
            aria-selected={i === active}
            onPointerDown={(e) => e.preventDefault()}
            onMouseEnter={() => setActive(() => i)}
            onClick={() => onPick(c)}
            className={cn("flex w-full items-center gap-2 rounded-[9px] px-2.5 py-1.5 text-left text-[13px]", i === active ? "bg-float-item" : "")}
          >
            <ChipStatus chip={c} />
            <span className="min-w-0 flex-1 truncate text-ink">{c.title}</span>
            <span className="flex shrink-0 items-center gap-1 text-[11px] text-faint">
              <span className="size-1.5 rounded-full" style={{ background: c.projectColor }} />
              {c.key}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- A suggested task ---------------- */

export type SuggestionDraft = {
  title: string;
  projectId: string;
  startDate: string;
  due: string;
  priority: Priority;
  owner: Suggestion["owner"];
};

type Panel = "project" | "dates" | "priority" | "owner" | null;

const day = (iso: string) => (iso ? format(parseISO(iso), "MMM d") : "");

/** One property of the task, the way the task page lists them: a quiet label, then the value. */
function Field({ icon, label, open, onClick, children }: { icon: ReactNode; label: string; open: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={onClick}
      className={cn("group flex h-9 w-full items-center gap-2 rounded-[10px] px-2.5 text-left text-[13px] transition-colors duration-150", open ? "bg-hover" : "hover:bg-hover-soft")}
    >
      <span className="flex w-[86px] shrink-0 items-center gap-2 text-faint">
        <span className="flex w-4 justify-center text-ghost">{icon}</span>
        {label}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2 text-ink">{children}</span>
      <CaretDown size={12} className={cn("shrink-0 text-ghost transition-[opacity,transform] duration-200", open ? "rotate-180 opacity-100" : "opacity-0 group-hover:opacity-100")} />
    </button>
  );
}

/**
 * The task the AI found in your note, ready to change and create. It reads
 * like a small task page: where it came from, an editable title, then its
 * properties as rows that open their choices in place. ⌘↵ (or Enter in the
 * title) creates it; Esc closes.
 */
export function SuggestionCard({
  suggestion,
  busy,
  onCreate,
  onDismiss,
  onClose,
  pickOwner,
}: {
  suggestion: Suggestion;
  busy: boolean;
  onCreate: (d: SuggestionDraft) => void;
  onDismiss: () => void;
  onClose: () => void;
  /** The people-and-agents picker; calls back with the choice. */
  pickOwner: (done: (o: Suggestion["owner"]) => void) => ReactNode;
}) {
  const { projects } = useProjects();
  const [d, setD] = useState<SuggestionDraft>({
    title: suggestion.title,
    projectId: suggestion.projectId && projects.some((p) => p.id === suggestion.projectId) ? suggestion.projectId : "",
    startDate: suggestion.startDate ?? "",
    due: suggestion.due ?? "",
    priority: Math.max(0, Math.min(4, suggestion.priority)) as Priority,
    owner: suggestion.owner,
  });
  const [panel, setPanel] = useState<Panel>(null);
  const [dateEnd, setDateEnd] = useState<"start" | "due">("due");
  const project = projects.find((p) => p.id === d.projectId);
  const ready = !!d.title.trim() && !!d.projectId && !busy;
  const create = () => ready && onCreate({ ...d, title: d.title.trim() });
  const toggle = (p: Panel) => setPanel((cur) => (cur === p ? null : p));
  const choice = "flex h-8 w-full items-center gap-2.5 rounded-[8px] px-2.5 text-left text-[13px] transition-colors hover:bg-hover";
  const dates = d.startDate && d.due ? `${day(d.startDate)} → ${day(d.due)}` : d.due ? `Due ${day(d.due)}` : d.startDate ? `Starts ${day(d.startDate)}` : "";

  return (
    <motion.div
      data-ui
      role="dialog"
      aria-label="Suggested task"
      initial={{ opacity: 0, y: -4, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -2, scale: 0.98, transition: { duration: 0.12 } }}
      transition={{ type: "spring", stiffness: 560, damping: 40, mass: 0.7 }}
      style={{ transformOrigin: "top left" }}
      // Floats on the canvas like its tool bars: the page's own colour, lifted by a soft shadow.
      className="flex w-[360px] flex-col rounded-[20px] bg-bg p-1.5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_14px_36px_-10px_rgb(0_0_0/0.16)] dark:bg-float dark:shadow-[0_16px_40px_-10px_rgb(0_0_0/0.6)]"
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          if (panel) setPanel(null);
          else onClose();
        } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          create();
        }
      }}
    >
      <div className="flex items-center gap-1.5 pl-3 pr-1 pt-1.5">
        <Sparkle size={13} className="text-accent" />
        <span className="flex-1 text-[12px] font-medium text-muted">Suggested task</span>
        <button type="button" aria-label="Close" onClick={onClose} className="inline-flex size-7 items-center justify-center rounded-full text-ghost transition-colors hover:bg-hover hover:text-ink">
          <X size={13} />
        </button>
      </div>

      {/* Where it came from, in your words. */}
      <p className="line-clamp-2 text-pretty px-3 pt-1 text-[12.5px] leading-[1.5] text-faint">“{suggestion.quote}”</p>

      <textarea
        aria-label="Task title"
        value={d.title}
        rows={1}
        autoFocus
        onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
        placeholder="Name the task"
        onChange={(e) => setD({ ...d, title: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.metaKey && !e.ctrlKey) {
            e.preventDefault();
            create();
          }
        }}
        className="field-sizing-content mx-1.5 mt-2.5 max-h-[96px] resize-none rounded-[8px] bg-transparent px-1.5 py-0.5 text-[17px] font-semibold leading-[1.3] tracking-[-0.015em] text-ink outline-none placeholder:text-ghost"
      />

      <div className="mt-2.5 flex flex-col">
        <Field icon={<Kanban size={14} />} label="Project" open={panel === "project"} onClick={() => toggle("project")}>
          {project ? (
            <>
              <span className="size-2 shrink-0 rounded-full" style={{ background: project.color }} />
              <span className="truncate">{project.name}</span>
            </>
          ) : (
            <span className="text-accent-ink">Choose a project</span>
          )}
        </Field>
        <Expand open={panel === "project"}>
          <div className="flex max-h-[220px] flex-col overflow-y-auto" data-scrolls>
            {projects.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setD({ ...d, projectId: p.id });
                  setPanel(null);
                }}
                className={choice}
              >
                <span className="size-2 shrink-0 rounded-full" style={{ background: p.color }} />
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                {p.id === d.projectId && <Check size={13} className="text-muted" />}
              </button>
            ))}
          </div>
        </Expand>

        <Field icon={<CalendarBlank size={14} />} label="Dates" open={panel === "dates"} onClick={() => toggle("dates")}>
          {dates ? <span className="tabular-nums">{dates}</span> : <span className="text-faint">No dates</span>}
        </Field>
        <Expand open={panel === "dates"}>
          <div className="flex flex-col gap-1">
            <div role="tablist" className="flex gap-0.5 rounded-[9px] bg-hover-soft p-0.5">
              {(["start", "due"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={dateEnd === k}
                  onClick={() => setDateEnd(k)}
                  className={cn("h-7 flex-1 rounded-[7px] text-[12px] tabular-nums transition-colors", dateEnd === k ? "bg-bg font-medium text-ink dark:bg-selected" : "text-muted hover:text-ink")}
                >
                  {k === "start" ? (d.startDate ? `Starts ${day(d.startDate)}` : "Start") : d.due ? `Due ${day(d.due)}` : "Due"}
                </button>
              ))}
            </div>
            <Calendar
              key={dateEnd}
              value={(dateEnd === "start" ? d.startDate : d.due) ? parseISO(dateEnd === "start" ? d.startDate : d.due) : undefined}
              onChange={(v) => {
                const iso = format(v, "yyyy-MM-dd");
                if (dateEnd === "start") {
                  setD({ ...d, startDate: iso, due: d.due && d.due < iso ? iso : d.due });
                  setDateEnd("due");
                } else setD({ ...d, due: iso, startDate: d.startDate && d.startDate > iso ? iso : d.startDate });
              }}
            />
            {(dateEnd === "start" ? d.startDate : d.due) && (
              <button type="button" onClick={() => setD(dateEnd === "start" ? { ...d, startDate: "" } : { ...d, due: "" })} className={cn(choice, "text-muted")}>
                Clear {dateEnd === "start" ? "start date" : "due date"}
              </button>
            )}
          </div>
        </Expand>

        <Field icon={<Lightning size={14} />} label="Priority" open={panel === "priority"} onClick={() => toggle("priority")}>
          {d.priority ? (
            <>
              <PriorityIcon priority={d.priority} />
              {PRIORITY_LABEL[d.priority]}
            </>
          ) : (
            <span className="text-faint">No priority</span>
          )}
        </Field>
        <Expand open={panel === "priority"}>
          {([4, 3, 2, 1, 0] as Priority[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => {
                setD({ ...d, priority: p });
                setPanel(null);
              }}
              className={choice}
            >
              <span className="flex w-4 justify-center">{p ? <PriorityIcon priority={p} /> : <span className="text-faint">–</span>}</span>
              <span className="flex-1">{PRIORITY_LABEL[p]}</span>
              {p === d.priority && <Check size={13} className="text-muted" />}
            </button>
          ))}
        </Expand>

        <Field icon={<User size={14} />} label="Owner" open={panel === "owner"} onClick={() => toggle("owner")}>
          {d.owner.kind === "none" ? (
            <span className="text-faint">No one yet</span>
          ) : (
            <>
              {d.owner.kind === "agent" ? (
                <AgentMark size={16} agent={{ id: d.owner.id, name: d.owner.name ?? "" }} />
              ) : (
                <PersonAvatar user={{ id: d.owner.id, name: d.owner.name ?? "", avatarVersion: d.owner.avatarVersion }} size={18} />
              )}
              <span className="truncate">{d.owner.name}</span>
              {d.owner.kind === "agent" && <span className="shrink-0 rounded-full bg-hover px-1.5 text-[10.5px] font-medium text-muted">Agent</span>}
            </>
          )}
        </Field>
        <Expand open={panel === "owner"}>
          {pickOwner((o) => {
            setD({ ...d, owner: o });
            setPanel(null);
          })}
        </Expand>
      </div>

      {suggestion.why && !panel && <p className="text-pretty px-3 pt-2.5 text-[12px] leading-[1.5] text-faint">{suggestion.why}</p>}

      <div className="mt-3 flex items-center gap-1 pb-0.5 pl-3 pr-0.5">
        <Kbd className="flex-1">⌘↵ to create</Kbd>
        <Button variant="quiet" size="md" onClick={onDismiss}>
          Not a task
        </Button>
        <Button variant="accent" size="md" disabled={!ready} title={!d.projectId ? "Choose a project first" : undefined} onClick={create}>
          {busy ? "Creating…" : "Create task"}
        </Button>
      </div>
    </motion.div>
  );
}

/** A property's choices, opening in place under its row. */
function Expand({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.2, ease: [0.2, 0.8, 0.2, 1] }}
          className="overflow-hidden"
        >
          <div className="mx-1 my-1 max-h-[300px] overflow-y-auto rounded-[12px] bg-hover-soft p-1 dark:bg-float-item" data-scrolls>
            {children}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

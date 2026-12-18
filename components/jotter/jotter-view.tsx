"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { noteService } from "@/services";
import type { ApiNote } from "@/lib/api/types";
import { noteKeys, useNote, useNoteActions, useNotes } from "@/hooks/api/use-notes";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { PageBar, PageBody, PageHeader } from "@/components/ui/page";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Loading, Skeleton } from "@/components/ui/skeleton";
import { Tip } from "@/components/ui/tooltip";
import { PersonAvatar } from "@/components/ui/identity";
import { ArrowLeft, Globe, Lock, Notebook, Plus, Trash } from "@/components/ui/icons";
import { JotCanvas } from "./jot-canvas";
import { parseContent, type Content } from "./model";

type SaveState = "saved" | "unsaved" | "saving" | "error";

/**
 * The jotter: your own notes in this workspace, each an endless page for
 * text, drawings, pictures and people. Private until you share one with the
 * workspace; then teammates can read it (only you change it). This is the
 * list; each note opens on its own page, /squiggle/<id>.
 */
export function JotterList() {
  const notes = useNotes();
  const router = useRouter();
  const actions = useNoteActions();
  const list = useMemo(() => notes.data ?? [], [notes.data]);
  const mine = list.filter((n) => n.mine);
  const shared = list.filter((n) => !n.mine);

  const newNote = () => actions.create.mutate(undefined, { onSuccess: (n) => router.push(`/squiggle/${n.id}`) });

  return (
    <>
      <PageBar crumbs={[{ label: "Squiggle" }]}>
        <Button variant="accent" size="sm" onClick={newNote} disabled={actions.create.isPending}>
          <Plus size={14} />
          New note
        </Button>
      </PageBar>
      <PageBody>
        <div className="flex items-end justify-between gap-4">
          <PageHeader title="Squiggle" lead="Your own pages to think on: write, draw, drop in pictures. Private until you share one with the team." />
          <Button variant="accent" size="sm" onClick={newNote} disabled={actions.create.isPending} className="md:hidden">
            <Plus size={14} />
            New note
          </Button>
        </div>
        {notes.isPending ? (
          <Loading label="Loading your notes" className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-[168px] rounded-[14px]" />
            ))}
          </Loading>
        ) : notes.isError ? (
          <p className="mt-8 text-muted">{notes.error.message}</p>
        ) : (
          <>
            <Grid label="Your notes" notes={mine} onNew={newNote} creating={actions.create.isPending} />
            {shared.length > 0 && <Grid label="Shared by teammates" notes={shared} />}
          </>
        )}
      </PageBody>
    </>
  );
}

function Grid({ label, notes, onNew, creating }: { label: string; notes: ApiNote[]; onNew?: () => void; creating?: boolean }) {
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-[13px] font-medium text-muted">{label}</h2>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
        <AnimatePresence initial={false}>
          {notes.map((n) => (
            <motion.li key={n.id} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.97 }}>
              <Link
                href={`/squiggle/${n.id}`}
                className="group flex h-[168px] flex-col overflow-hidden rounded-[14px] bg-hover-soft transition-colors hover:bg-hover"
              >
                {/* A sheet of the dotted page, like the canvas it opens. */}
                <span className="empty-canvas relative flex-1">
                  <Notebook size={20} className="absolute left-4 top-4 text-faint transition-colors group-hover:text-muted" />
                </span>
                <span className="flex items-center gap-2.5 px-4 pb-3.5 pt-2">
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className={cn("truncate text-[14px] font-medium", n.title ? "text-ink" : "text-muted")}>{n.title || "Untitled note"}</span>
                    <span className="truncate text-[12px] text-faint">
                      {!n.mine && `${n.owner.name?.split(" ")[0] ?? "Someone"} · `}
                      {ago(n.updatedAt)}
                    </span>
                  </span>
                  {n.mine ? (
                    n.shared ? (
                      <Tip label="Shared with the workspace">
                        <Globe size={15} className="shrink-0 text-muted" />
                      </Tip>
                    ) : (
                      <Tip label="Private">
                        <Lock size={15} className="shrink-0 text-faint" />
                      </Tip>
                    )
                  ) : (
                    <PersonAvatar user={{ id: n.owner.id, name: n.owner.name ?? "", avatarVersion: n.owner.avatarVersion }} size={22} />
                  )}
                </span>
              </Link>
            </motion.li>
          ))}
          {onNew && (
            <motion.li key="new" layout>
              <button
                type="button"
                onClick={onNew}
                disabled={creating}
                className="flex h-[168px] w-full flex-col items-center justify-center gap-2 rounded-[14px] text-muted ring-1 ring-inset ring-rule transition-colors hover:bg-hover-soft hover:text-ink disabled:opacity-60"
              >
                <Plus size={18} />
                <span className="text-[13px]">New note</span>
              </button>
            </motion.li>
          )}
        </AnimatePresence>
      </ul>
    </section>
  );
}

const ago = (iso: string) => {
  const s = formatDistanceToNowStrict(parseISO(iso), { addSuffix: true });
  return /second/.test(s) ? "Edited just now" : `Edited ${s}`;
};

/** A note's own page: the canvas fills it. */
export function NotePage({ id }: { id: string }) {
  const router = useRouter();
  return (
    // Under the 48px top bar on phones; the whole height beside the sidebar on wider screens.
    <div className="relative flex h-[calc(100dvh-48px)] min-w-0 flex-col overflow-hidden md:h-dvh">
      <OpenNote id={id} onDeleted={() => router.replace("/squiggle")} />
    </div>
  );
}

/** One note: its title, who can see it, and the canvas, saved as you go. */
function OpenNote({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const q = useNote(id);
  const note = q.data;
  const actions = useNoteActions();
  const save = useNoteSaver(id);
  const initial = useMemo(() => (note ? parseContent(note.content) : null), [note?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (q.isError) return <p className="m-auto text-muted">{q.error.message}</p>;
  if (!note || !initial)
    return (
      <Loading label="Opening the note" className="m-auto">
        <Skeleton className="size-10 rounded-full" />
      </Loading>
    );

  return (
    <>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-14 items-center gap-1 px-3 sm:px-5 [&>*]:pointer-events-auto" data-ui>
        <Tip label="All notes">
          <Link href="/squiggle" aria-label="All notes" className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-faint transition-colors hover:bg-hover hover:text-ink">
            <ArrowLeft size={16} />
          </Link>
        </Tip>
        <div className="flex min-w-0 items-baseline gap-2">
          {note.mine ? (
            <TitleInput key={note.id} value={note.title} onSave={(title) => actions.update.mutate({ id, title })} />
          ) : (
            <h2 className="truncate px-1.5 text-[15px] font-medium">{note.title || "Untitled note"}</h2>
          )}
          {!note.mine && <span className="shrink-0 whitespace-nowrap text-[12px] text-faint">{note.owner.name} · view only</span>}
        </div>
        <span className="pointer-events-none flex-1" />
        {note.mine && (
          <>
            <SaveMark state={save.state} onRetry={save.retry} />
            <SharedSwitch shared={note.shared} onChange={(shared) => actions.update.mutate({ id, shared })} />
            <ConfirmDelete
              question={<>Delete “{note.title || "Untitled note"}”? Its text, drawings and pictures go too.</>}
              action="Delete note"
              onConfirm={() => {
                save.discard();
                actions.remove.mutate(id, { onSuccess: onDeleted });
              }}
            >
              <button type="button" aria-label="Delete note" className="inline-flex size-8 items-center justify-center rounded-full text-faint transition-colors hover:bg-hover hover:text-ink">
                <Trash size={15} />
              </button>
            </ConfirmDelete>
          </>
        )}
      </header>
      <JotCanvas noteId={id} initial={initial} readOnly={!note.mine} canTag={note.mine && note.shared} onChange={note.mine ? save.change : () => {}} />
    </>
  );
}

/**
 * Saves a note as it changes, without getting in the way:
 * - edits save once you pause (0.7 s), and at least every 4 s while you keep going;
 * - moving around the page (pan, zoom) saves quietly, later, and shows nothing;
 * - nothing is sent when nothing changed;
 * - a failed save retries on its own (2, 5, then 15 s) and when you come back online;
 * - leaving the page or switching tabs sends what's waiting.
 */
function useNoteSaver(id: string) {
  const qc = useQueryClient();
  const { patchRow } = useNoteActions();
  const [state, setState] = useState<SaveState>("saved");
  const pending = useRef<Content | null>(null);
  const lastSaved = useRef<string | null>(null); // the items as last saved, to skip saves that change nothing
  const lastView = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const firstEdit = useRef<number | null>(null);
  const failures = useRef(0);
  const inFlight = useRef(false);
  // Retries call the latest flush.
  const again = useRef<() => void>(() => {});

  const flush = useCallback(async (): Promise<void> => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const c = pending.current;
    if (!c || inFlight.current) return;
    const items = JSON.stringify(c.items);
    const view = JSON.stringify(c.view);
    if (items === lastSaved.current && view === lastView.current) {
      pending.current = null;
      setState("saved");
      return;
    }
    const quiet = items === lastSaved.current; // only the view moved
    pending.current = null;
    firstEdit.current = null;
    inFlight.current = true;
    if (!quiet) setState("saving");
    try {
      const n = await noteService.update(id, { content: c });
      lastSaved.current = items;
      lastView.current = view;
      failures.current = 0;
      qc.setQueryData<ApiNote>(noteKeys.one(id), (old) => old && { ...old, content: c, updatedAt: n.updatedAt });
      if (!quiet) patchRow({ id, updatedAt: n.updatedAt });
      setState(pending.current ? "unsaved" : "saved");
    } catch {
      pending.current ??= c;
      failures.current += 1;
      setState("error");
      timer.current = setTimeout(() => again.current(), [2000, 5000, 15000][Math.min(failures.current - 1, 2)]);
    } finally {
      inFlight.current = false;
      if (pending.current && !timer.current) timer.current = setTimeout(() => again.current(), 700);
    }
  }, [id, qc, patchRow]);
  useEffect(() => {
    again.current = () => void flush();
  }, [flush]);

  const change = useCallback(
    (c: Content) => {
      // The first content is what was loaded: count it as saved.
      if (lastSaved.current === null) {
        lastSaved.current = JSON.stringify(c.items);
        lastView.current = JSON.stringify(c.view);
      }
      pending.current = c;
      const edited = JSON.stringify(c.items) !== lastSaved.current;
      if (edited) {
        setState((s) => (s === "error" ? s : "unsaved"));
        firstEdit.current ??= Date.now();
      }
      if (timer.current) clearTimeout(timer.current);
      // While someone keeps typing or drawing, still save every few seconds.
      const waited = firstEdit.current ? Date.now() - firstEdit.current : 0;
      timer.current = setTimeout(() => void flush(), !edited ? 3000 : waited > 4000 ? 0 : 700);
    },
    [flush],
  );

  useEffect(() => {
    const send = () => {
      if (!pending.current) return;
      void fetch(`/api/v1/notes/${id}`, {
        method: "PATCH",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: pending.current }),
      });
      pending.current = null;
    };
    const hidden = () => document.visibilityState === "hidden" && void flush();
    const online = () => void flush();
    window.addEventListener("pagehide", send);
    document.addEventListener("visibilitychange", hidden);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("pagehide", send);
      document.removeEventListener("visibilitychange", hidden);
      window.removeEventListener("online", online);
      void flush();
    };
  }, [id, flush]);

  return {
    state,
    change,
    retry: () => void flush(),
    discard: () => {
      pending.current = null;
      if (timer.current) clearTimeout(timer.current);
    },
  };
}

/** A small mark, top right: a spinning ring while saving, a dot for unsaved edits, a check once saved. */
function SaveMark({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  const label = { saved: "All changes saved", unsaved: "Saving soon", saving: "Saving…", error: "Couldn't save. Retrying; click to try now." }[state];
  return (
    <Tip label={label}>
      <button
        type="button"
        aria-label={label}
        onClick={state === "error" ? onRetry : undefined}
        className={cn("relative inline-flex size-8 items-center justify-center rounded-full", state === "error" ? "cursor-pointer hover:bg-hover" : "cursor-default")}
      >
        <span aria-live="polite" className="sr-only">
          {state === "saving" ? "Saving" : state === "error" ? "Not saved" : ""}
        </span>
        <AnimatePresence mode="wait" initial={false}>
          {state === "saving" ? (
            <motion.svg key="saving" initial={{ opacity: 0 }} animate={{ opacity: 1, rotate: 360 }} exit={{ opacity: 0 }} transition={{ rotate: { repeat: Infinity, duration: 0.9, ease: "linear" } }} width="14" height="14" viewBox="0 0 16 16" aria-hidden>
              <circle cx="8" cy="8" r="6" fill="none" stroke="var(--rule)" strokeWidth="1.6" />
              <path d="M8 2a6 6 0 0 1 6 6" fill="none" stroke="var(--muted)" strokeWidth="1.6" strokeLinecap="round" />
            </motion.svg>
          ) : state === "saved" ? (
            <motion.svg key="saved" initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: [0, 1, 1, 0.45], scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.6, times: [0, 0.15, 0.7, 1] }} width="14" height="14" viewBox="0 0 16 16" aria-hidden>
              <path d="M3.5 8.5 6.5 11.5 12.5 4.5" fill="none" stroke="var(--faint)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </motion.svg>
          ) : (
            <motion.span key={state} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className={cn("size-[7px] rounded-full", state === "error" ? "bg-warn-ink" : "bg-ghost")} />
          )}
        </AnimatePresence>
      </button>
    </Tip>
  );
}

function TitleInput({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  const commit = () => {
    const t = v.trim();
    if (t !== value) onSave(t);
  };
  return (
    <input
      value={v}
      maxLength={200}
      placeholder="Untitled note"
      aria-label="Note title"
      onChange={(e) => setV(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          setV(value);
          requestAnimationFrame(() => (e.target as HTMLInputElement).blur());
        }
      }}
      className="field-sizing-content h-8 min-w-[9ch] max-w-[46vw] rounded-[8px] bg-transparent px-1.5 text-[15px] font-medium text-ink outline-none placeholder:text-ghost hover:bg-hover-soft focus:bg-hover-soft"
    />
  );
}

/** Private or shared with the workspace. Shared notes can tag people; teammates can read them. */
function SharedSwitch({ shared, onChange }: { shared: boolean; onChange: (v: boolean) => void }) {
  const opts = [
    { v: false, label: "Private", icon: <Lock size={13} />, hint: "Only you can see this note" },
    { v: true, label: "Shared", icon: <Globe size={13} />, hint: "Everyone in the workspace can read it, and you can tag people" },
  ];
  return (
    <div role="radiogroup" aria-label="Who can see this note" className="flex rounded-full bg-hover-soft p-0.5">
      {opts.map((o) => (
        <Tip key={o.label} label={o.hint}>
          <button
            type="button"
            role="radio"
            aria-checked={shared === o.v}
            onClick={() => shared !== o.v && onChange(o.v)}
            className={cn("relative inline-flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] transition-colors", shared === o.v ? "font-medium text-ink" : "text-faint hover:text-ink")}
          >
            {shared === o.v && <motion.span layoutId="note-shared" className="absolute inset-0 rounded-full bg-bg dark:bg-selected" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
            <span className="relative">{o.icon}</span>
            <span className="relative max-sm:sr-only">{o.label}</span>
          </button>
        </Tip>
      ))}
    </div>
  );
}

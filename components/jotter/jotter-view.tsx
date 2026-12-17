"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { toast } from "sonner";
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
 * list; each note opens on its own page, /jotter/<id>.
 */
export function JotterList() {
  const notes = useNotes();
  const router = useRouter();
  const actions = useNoteActions();
  const list = useMemo(() => notes.data ?? [], [notes.data]);
  const mine = list.filter((n) => n.mine);
  const shared = list.filter((n) => !n.mine);

  const newNote = () => actions.create.mutate(undefined, { onSuccess: (n) => router.push(`/jotter/${n.id}`) });

  return (
    <>
      <PageBar crumbs={[{ label: "Jotter" }]}>
        <Button variant="accent" size="sm" onClick={newNote} disabled={actions.create.isPending}>
          <Plus size={14} />
          New note
        </Button>
      </PageBar>
      <PageBody>
        <div className="flex items-end justify-between gap-4">
          <PageHeader title="Jotter" lead="Your own pages to think on: write, draw, drop in pictures. Private until you share one with the team." />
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
                href={`/jotter/${n.id}`}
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
    <div className="relative flex h-svh min-w-0 flex-col overflow-hidden">
      <OpenNote id={id} onDeleted={() => router.replace("/jotter")} />
    </div>
  );
}

/** One note: its title, who can see it, and the canvas, saved as you go. */
function OpenNote({ id, onDeleted }: { id: string; onDeleted: () => void }) {
  const q = useNote(id);
  const qc = useQueryClient();
  const actions = useNoteActions();
  const [save, setSave] = useState<SaveState>("saved");
  const pending = useRef<Content | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const note = q.data;

  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const c = pending.current;
    if (!c) return;
    pending.current = null;
    setSave("saving");
    try {
      const n = await noteService.update(id, { content: c });
      qc.setQueryData<ApiNote>(noteKeys.one(id), (old) => old && { ...old, content: c, updatedAt: n.updatedAt });
      actions.patchRow({ id, updatedAt: n.updatedAt });
      setSave(pending.current ? "unsaved" : "saved");
    } catch (e) {
      pending.current ??= c;
      setSave("error");
      toast.error((e as Error).message);
    }
  }, [id, qc, actions]);

  const onChange = useCallback(
    (c: Content) => {
      pending.current = c;
      setSave("unsaved");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 900);
    },
    [flush],
  );

  // Leaving the note (or the page) saves what's waiting.
  useEffect(() => {
    const leave = () => {
      if (!pending.current) return;
      void fetch(`/api/v1/notes/${id}`, {
        method: "PATCH",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: pending.current }),
      });
    };
    window.addEventListener("pagehide", leave);
    return () => {
      window.removeEventListener("pagehide", leave);
      void flush();
    };
  }, [id, flush]);

  const initial = useMemo(() => (note ? parseContent(note.content) : null), [note?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (q.isError) return <p className="m-auto text-muted">{q.error.message}</p>;
  if (!note || !initial)
    return (
      <Loading label="Opening the note" className="m-auto">
        <Skeleton className="size-12 rounded-[14px]" />
      </Loading>
    );

  return (
    <>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-14 items-center gap-2 px-3 sm:px-4 [&>*]:pointer-events-auto" data-ui>
        <Tip label="All notes">
          <Link href="/jotter" aria-label="All notes" className="inline-flex size-9 shrink-0 items-center justify-center rounded-[9px] bg-bg/90 text-muted backdrop-blur transition-colors hover:bg-hover hover:text-ink">
            <ArrowLeft size={16} />
          </Link>
        </Tip>
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-[11px] bg-bg/90 py-1 pl-1 pr-2 backdrop-blur md:max-w-[520px]">
          {note.mine ? (
            <TitleInput key={note.id} value={note.title} onSave={(title) => actions.update.mutate({ id, title })} />
          ) : (
            <h2 className="truncate px-2 text-[17px] font-semibold">{note.title || "Untitled note"}</h2>
          )}
          {!note.mine && (
            <span className="shrink-0 whitespace-nowrap text-[12px] text-faint">
              by {note.owner.name} · view only
            </span>
          )}
        </div>
        {note.mine && (
          <>
            <SaveLabel state={save} />
            <SharedSwitch shared={note.shared} onChange={(shared) => actions.update.mutate({ id, shared })} />
            <ConfirmDelete
              question={<>Delete “{note.title || "Untitled note"}”? Its text, drawings and pictures go too.</>}
              action="Delete note"
              onConfirm={() => {
                pending.current = null;
                actions.remove.mutate(id, { onSuccess: onDeleted });
              }}
            >
              <button type="button" aria-label="Delete note" className="inline-flex size-9 items-center justify-center rounded-[9px] text-muted transition-colors hover:bg-hover hover:text-ink">
                <Trash size={16} />
              </button>
            </ConfirmDelete>
          </>
        )}
      </header>
      <JotCanvas noteId={id} initial={initial} readOnly={!note.mine} canTag={note.mine && note.shared} onChange={note.mine ? onChange : () => {}} />
    </>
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
      className="h-9 min-w-0 flex-1 rounded-[8px] bg-transparent px-2 text-[17px] font-semibold tracking-[-0.01em] text-ink outline-none placeholder:text-ghost focus:bg-hover-soft"
    />
  );
}

function SaveLabel({ state }: { state: SaveState }) {
  const text = { saved: "Saved", unsaved: "Editing…", saving: "Saving…", error: "Not saved" }[state];
  return (
    <span aria-live="polite" className={cn("hidden whitespace-nowrap text-[12px] tabular-nums sm:inline", state === "error" ? "text-warn-ink" : "text-faint")}>
      {text}
    </span>
  );
}

/** Private or shared with the workspace. Shared notes can tag people; teammates can read them. */
function SharedSwitch({ shared, onChange }: { shared: boolean; onChange: (v: boolean) => void }) {
  const opts = [
    { v: false, label: "Private", icon: <Lock size={13} />, hint: "Only you can see this note" },
    { v: true, label: "Shared", icon: <Globe size={13} />, hint: "Everyone in the workspace can read it, and you can tag people" },
  ];
  return (
    <div role="radiogroup" aria-label="Who can see this note" className="flex rounded-[10px] bg-hover-soft p-0.5">
      {opts.map((o) => (
        <Tip key={o.label} label={o.hint}>
          <button
            type="button"
            role="radio"
            aria-checked={shared === o.v}
            onClick={() => shared !== o.v && onChange(o.v)}
            className={cn("relative inline-flex h-8 items-center gap-1.5 rounded-[8px] px-2.5 text-[12px] transition-colors", shared === o.v ? "font-medium text-ink" : "text-muted hover:text-ink")}
          >
            {shared === o.v && <motion.span layoutId="note-shared" className="absolute inset-0 rounded-[8px] bg-bg dark:bg-selected" transition={{ type: "spring", stiffness: 520, damping: 40 }} />}
            <span className="relative">{o.icon}</span>
            <span className="relative max-sm:sr-only">{o.label}</span>
          </button>
        </Tip>
      ))}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { noteService } from "@/services";
import type { ApiNote } from "@/lib/api/types";
import { noteKeys, useNotes } from "@/hooks/api/use-notes";
import { useQuickJot } from "@/lib/quick-jot";
import { cn } from "@/lib/utils";
import { Tip } from "@/components/ui/tooltip";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { ArrowUpRight, CaretDown, Check, Microphone, Minus, Plus, StickyNote } from "@/components/ui/icons";
import { RichEditor, type EditorHandle } from "./editor";
import { useTaskChips } from "./tasks";
import { dictationSupported, useDictation } from "./dictation";
import { parseContent, placeNext, TASK_REF, type TextItem } from "./model";

type Save = "idle" | "saving" | "saved" | "error";

/**
 * The first line of a jot, as a note title: "#SQ-12" reads "SQ-12" and
 * "@Ada Obi" reads "Ada Obi". While still typing, a half-typed "#pri" or
 * "@ad" at the end is left out (the title is set again on Done).
 */
const titleFrom = (text: string, typing = false) => {
  let line = text.split("\n").map((l) => l.trim()).find(Boolean) ?? "";
  if (typing) line = line.replace(/(^|\s)[#@][^\s#@]*$/, "");
  return line.replace(/#(SQ-\d+)/gi, "$1").replace(/(^|\s)@(?=\S)/g, "$1").trim().slice(0, 60);
};

/**
 * The quick jot: a sticky note over any page. ⌘J (or J when you're not
 * typing) opens it; drag it by its top, resize it from the corner, fold it
 * into a tab while you work, and press Done when you're finished. What you
 * write is a text block in a jotter note: a new one, or one of yours.
 */
export function QuickJot() {
  const s = useQuickJot();
  const hydrate = useQuickJot((x) => x.hydrate);
  useEffect(() => hydrate(), [hydrate]);

  // ⌘J / Ctrl+J anywhere; J on its own when you're not typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      const typing = !!t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
      const mod = (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "j";
      const bare = !typing && !e.metaKey && !e.ctrlKey && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "j";
      if (!mod && !bare) return;
      if (bare && document.querySelector("[role=dialog]:not([data-ui])")) return;
      e.preventDefault();
      const q = useQuickJot.getState();
      if (!q.open) q.start();
      else if (q.collapsed) q.expand();
      else if (mod) q.collapse();
      else document.querySelector<HTMLElement>("[data-quick-jot] [contenteditable=true]")?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <AnimatePresence>
      {s.open && (s.collapsed ? <Tab key="tab" /> : <Sticky key={`sticky-${s.session}-${s.itemId}`} />)}
    </AnimatePresence>
  );
}

/** Folded away: a small tab in the corner with the note's first words. */
function Tab() {
  const expand = useQuickJot((x) => x.expand);
  const noteId = useQuickJot((x) => x.noteId);
  const notes = useNotes();
  const name = notes.data?.find((n) => n.id === noteId)?.title || "Quick jot";
  return (
    <motion.button
      type="button"
      data-quick-jot
      initial={{ opacity: 0, y: 10, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 10, scale: 0.95 }}
      transition={{ type: "spring", stiffness: 520, damping: 38 }}
      onClick={expand}
      className="fixed bottom-[max(16px,env(safe-area-inset-bottom))] right-4 z-[70] flex h-10 max-w-[260px] items-center gap-2 rounded-full bg-[#FFF6DC] pl-3 pr-4 text-[13px] font-medium text-[#5C4A1A] shadow-[0_1px_2px_rgb(0_0_0/0.05),0_10px_28px_-8px_rgb(0_0_0/0.22)] transition-transform hover:-translate-y-0.5 dark:bg-[#2E2918] dark:text-[#EBDDB3]"
    >
      <StickyNote size={16} />
      <span className="truncate">{name}</span>
      <span className="ml-1 shrink-0 text-[11px] font-normal opacity-60">⌘J</span>
    </motion.button>
  );
}

function Sticky() {
  const s = useQuickJot();
  const qc = useQueryClient();
  const router = useRouter();
  const notes = useNotes();
  const mine = useMemo(() => (notes.data ?? []).filter((n) => n.mine), [notes.data]);
  const target = mine.find((n) => n.id === s.noteId);

  const [text, setText] = useState("");
  const [loaded, setLoaded] = useState(!s.noteId); // a new note starts empty
  const [save, setSave] = useState<Save>("idle");
  // Once words are in a note, this jot stays with that note.
  const [started, setStarted] = useState(false);
  const saved = useRef(""); // the text as last saved
  const latest = useRef("");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const editorRef = useRef<EditorHandle>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // Writing into a note that already has this block (after a reload): start from its text.
  useEffect(() => {
    if (loaded || !s.noteId) return;
    let live = true;
    qc.fetchQuery({ queryKey: noteKeys.one(s.noteId), queryFn: () => noteService.get(s.noteId!) })
      .then((n) => {
        if (!live) return;
        const it = parseContent(n.content).items.find((i) => i.id === s.itemId) as TextItem | undefined;
        saved.current = latest.current = it?.text ?? "";
        setText(saved.current);
        setStarted(!!saved.current);
        setLoaded(true);
      })
      .catch(() => live && setLoaded(true));
    return () => {
      live = false;
    };
  }, [loaded, s.noteId, s.itemId, qc]);

  /** Puts the text into its block in the note: making the note, and the block, the first time. */
  const flush = useCallback(async () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const value = latest.current;
    if (value === saved.current) return;
    const q = useQuickJot.getState();
    if (!q.noteId && !value.trim()) return;
    setSave("saving");
    try {
      let noteId = q.noteId;
      if (!noteId) {
        const n = await noteService.create(titleFrom(value, true));
        noteId = n.id;
        useQuickJot.getState().bound(noteId);
        qc.setQueryData<ApiNote[]>(noteKeys.list, (old = []) => [n, ...old.filter((x) => x.id !== n.id)]);
      }
      const note = await qc.fetchQuery({ queryKey: noteKeys.one(noteId), queryFn: () => noteService.get(noteId!), staleTime: 0 });
      const content = parseContent(note.content);
      const items = [...content.items];
      const at = items.findIndex((i) => i.id === q.itemId);
      if (!value.trim()) {
        if (at >= 0) items.splice(at, 1);
      } else if (at >= 0) {
        items[at] = { ...(items[at] as TextItem), text: value };
      } else {
        // A new block, right under what you were last working on in that note.
        const at = placeNext(items, content.view);
        items.push({ id: q.itemId, type: "text", x: at.x, y: at.y, w: at.w, text: value, size: "m", color: "ink" });
      }
      const next = { ...content, items };
      const n = await noteService.update(noteId, { content: next });
      qc.setQueryData<ApiNote>(noteKeys.one(noteId), (old) => old && { ...old, content: next, updatedAt: n.updatedAt });
      qc.setQueryData<ApiNote[]>(noteKeys.list, (old) => old?.map((x) => (x.id === noteId ? { ...x, updatedAt: n.updatedAt } : x)));
      saved.current = value;
      setStarted(true);
      setSave(latest.current === value ? "saved" : "idle");
    } catch (e) {
      setSave("error");
      toast.error((e as Error).message);
    }
  }, [qc]);

  const onChange = (v: string) => {
    latest.current = v;
    setText(v);
    setSave("idle");
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 700);
  };

  // Leaving the page with words waiting: save them.
  useEffect(() => {
    const away = () => void flush();
    window.addEventListener("pagehide", away);
    return () => {
      window.removeEventListener("pagehide", away);
      void flush();
    };
  }, [flush]);

  const dict = useDictation((p) => editorRef.current?.insertSpoken(p));

  /** Write into another note (or a new one), then straight back to writing. */
  const pick = (noteId: string | null) => {
    s.target(noteId);
    // After the menu has closed and handed focus back.
    setTimeout(() => editorRef.current?.focusEnd(), 60);
  };
  const [canDictate] = useState(dictationSupported);

  const done = async () => {
    dict.stop();
    await flush();
    const q = useQuickJot.getState();
    const noteId = q.noteId;
    if (noteId && q.fresh && latest.current.trim()) {
      const title = titleFrom(latest.current);
      const n = await noteService.update(noteId, { title }).catch(() => null);
      if (n) qc.setQueryData<ApiNote[]>(noteKeys.list, (old) => old?.map((x) => (x.id === noteId ? { ...x, title } : x)));
    }
    q.close();
    if (noteId && latest.current.trim())
      toast.success("Saved to Squiggle", { action: { label: "Open", onClick: () => router.push(`/squiggle/${noteId}`) } });
  };

  /* ---------- Where it sits ---------- */

  // First time: bottom right. Afterwards, where you left it (kept on screen).
  const [pos, setPos] = useState(() => {
    const W = typeof window === "undefined" ? 1200 : window.innerWidth;
    const H = typeof window === "undefined" ? 800 : window.innerHeight;
    const w = Math.min(s.w, W - 24);
    const h = Math.min(s.h, H - 24);
    const x = s.x < 0 ? W - w - 24 : Math.max(12, Math.min(s.x, W - w - 12));
    const y = s.y < 0 ? H - h - 24 : Math.max(12, Math.min(s.y, H - h - 12));
    return { x, y, w, h };
  });
  const drag = useRef<{ kind: "move" | "size"; sx: number; sy: number; start: typeof pos } | null>(null);
  const grab = (kind: "move" | "size", e: React.PointerEvent) => {
    if (kind === "move" && (e.target as HTMLElement).closest("button, [role=menu]")) return;
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { kind, sx: e.clientX, sy: e.clientY, start: pos };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const W = window.innerWidth;
    const H = window.innerHeight;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (d.kind === "move") setPos({ ...d.start, x: Math.max(8, Math.min(d.start.x + dx, W - d.start.w - 8)), y: Math.max(8, Math.min(d.start.y + dy, H - 48)) });
    else setPos({ ...d.start, w: Math.max(280, Math.min(d.start.w + dx, W - d.start.x - 8)), h: Math.max(200, Math.min(d.start.h + dy, H - d.start.y - 8)) });
  };
  const onUp = () => {
    if (!drag.current) return;
    drag.current = null;
    s.place(pos);
  };

  const keys = useMemo(() => [...new Set([...text.matchAll(TASK_REF)].map((m) => `SQ-${m[1]}`))].sort(), [text]);
  const chips = useTaskChips(keys);

  return (
    <motion.div
      ref={boxRef}
      data-quick-jot
      role="dialog"
      aria-label="Quick jot"
      initial={{ opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 12, scale: 0.96, transition: { duration: 0.14 } }}
      transition={{ type: "spring", stiffness: 480, damping: 36 }}
      style={{ left: pos.x, top: pos.y, width: pos.w, height: pos.h, transformOrigin: "bottom right" }}
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
          e.preventDefault();
          void done();
        }
      }}
      className={cn(
        "fixed z-[70] flex flex-col overflow-hidden rounded-[18px] bg-[#FFF8E5] text-[#3D3218] shadow-[0_1px_2px_rgb(0_0_0/0.05),0_18px_44px_-12px_rgb(0_0_0/0.28)] dark:bg-[#29251A] dark:text-[#EFE6CC]",
        // Phones: a sheet along the bottom.
        "max-md:!inset-x-3 max-md:!bottom-[max(12px,env(safe-area-inset-bottom))] max-md:!left-3 max-md:!top-auto max-md:!h-[48svh] max-md:!w-auto",
      )}
    >
      {/* The top: drag it from here. */}
      <div onPointerDown={(e) => grab("move", e)} onPointerMove={onMove} onPointerUp={onUp} className="flex h-11 shrink-0 cursor-grab items-center gap-1 pl-3 pr-1.5 active:cursor-grabbing">
        <StickyNote size={15} className="shrink-0 opacity-70" />
        <Menu>
          <Tip label={started ? "This jot is going into this note" : "Write into a new note, or one of yours"}>
            <MenuTrigger asChild disabled={started}>
              <button type="button" className="flex min-w-0 items-center gap-1 rounded-[7px] px-1.5 py-1 text-[13px] font-medium transition-colors hover:bg-black/5 disabled:hover:bg-transparent dark:hover:bg-white/5">
                <span className="truncate">{target ? target.title || "Untitled note" : "New note"}</span>
                {!started && <CaretDown size={11} className="shrink-0 opacity-60" />}
              </button>
            </MenuTrigger>
          </Tip>
          <MenuContent align="start" className="z-[80] max-h-[320px] w-[240px] overflow-y-auto">
            <MenuItem icon={<Plus size={13} />} onSelect={() => pick(null)}>
              New note
            </MenuItem>
            {mine.length > 0 && (
              <>
                <MenuSeparator />
                <MenuLabel>Add to one of your notes</MenuLabel>
                {mine.map((n) => (
                  <MenuItem key={n.id} icon={<StickyNote size={13} />} onSelect={() => pick(n.id)}>
                    <span className="truncate">{n.title || "Untitled note"}</span>
                  </MenuItem>
                ))}
              </>
            )}
          </MenuContent>
        </Menu>
        <span className="flex-1" />
        <SaveDot state={save} />
        <IconBtn label={!canDictate ? "Dictation works in Chrome, Edge and Safari" : dict.listening ? "Stop dictating" : "Dictate"} on={dict.listening} disabled={!canDictate} keepFocus onClick={() => (dict.listening ? dict.stop() : dict.start())}>
          <Microphone size={15} />
        </IconBtn>
        {s.noteId && (
          <IconBtn label="Open the note" onClick={() => void flush().then(() => router.push(`/squiggle/${s.noteId}`))}>
            <ArrowUpRight size={15} />
          </IconBtn>
        )}
        <IconBtn label="Fold away (⌘J)" onClick={() => void flush().then(s.collapse)}>
          <Minus size={15} />
        </IconBtn>
        <Tip label="Done (⌘↵)">
          <button type="button" onClick={() => void done()} className="ml-0.5 inline-flex h-8 items-center gap-1 rounded-full bg-[#F3E3B5] px-3 text-[12.5px] font-semibold text-[#5C4A1A] transition-colors hover:bg-[#EDD89E] dark:bg-[#433B22] dark:text-[#F3E3B5] dark:hover:bg-[#4D4428]">
            <Check size={13} />
            Done
          </button>
        </Tip>
      </div>

      {/* The writing. */}
      {/* Clicking anywhere in the paper puts the cursor at the end of the text. */}
      <div
        className="min-h-0 flex-1 cursor-text overflow-y-auto px-4 pb-3 pt-1 text-[15px] leading-[1.55]"
        data-scrolls
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest("[contenteditable=true], button, a")) return;
          e.preventDefault();
          editorRef.current?.focusEnd();
        }}
      >
        {loaded ? (
          <RichEditor key={`${s.session}-${s.itemId}`} handle={editorRef} value={text} caret={null} chips={chips} onChange={onChange} onDone={() => void flush()} />
        ) : (
          <span className="text-[13px] opacity-50">Opening…</span>
        )}
      </div>

      <AnimatePresence>
        {dict.listening && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            aria-live="polite"
            className="shrink-0 truncate px-4 pb-1 text-[12px] opacity-60"
          >
            {dict.interim || "Listening…"}
          </motion.p>
        )}
      </AnimatePresence>
      <p className="flex shrink-0 items-center gap-2 px-4 pb-2.5 text-[11px] opacity-45">
        <span># task · @ person</span>·<span>⌘↵ done</span>·<span>⌘J fold</span>
      </p>

      {/* Resize from the corner. */}
      <span
        aria-hidden
        onPointerDown={(e) => grab("size", e)}
        onPointerMove={onMove}
        onPointerUp={onUp}
        className="absolute bottom-0 right-0 size-5 cursor-nwse-resize max-md:hidden"
        style={{ background: "linear-gradient(135deg, transparent 55%, currentColor 55%, currentColor 60%, transparent 60%, transparent 72%, currentColor 72%, currentColor 77%, transparent 77%)", opacity: 0.25 }}
      />
    </motion.div>
  );
}

function SaveDot({ state }: { state: Save }) {
  const label = { idle: "", saving: "Saving…", saved: "Saved to Squiggle", error: "Not saved yet" }[state];
  if (state === "idle") return null;
  return (
    <Tip label={label}>
      <span aria-label={label} className="mr-1 inline-flex size-6 items-center justify-center">
        {state === "saving" ? (
          <motion.span className="size-3 rounded-full border-[1.5px] border-current border-t-transparent opacity-50" animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 0.8, ease: "linear" }} />
        ) : state === "saved" ? (
          <Check size={13} className="opacity-45" />
        ) : (
          <span className="size-1.5 rounded-full bg-warn-ink" />
        )}
      </span>
    </Tip>
  );
}

function IconBtn({ label, onClick, children, on, disabled, keepFocus }: { label: string; onClick: () => void; children: React.ReactNode; on?: boolean; disabled?: boolean; keepFocus?: boolean }) {
  return (
    <Tip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={on}
        disabled={disabled}
        onPointerDown={keepFocus ? (e) => e.preventDefault() : undefined}
        onClick={onClick}
        className={cn(
          "relative inline-flex size-8 items-center justify-center rounded-full transition-colors disabled:opacity-35",
          on ? "bg-accent-soft text-accent-ink" : "opacity-70 hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/5",
        )}
      >
        {children}
      </button>
    </Tip>
  );
}

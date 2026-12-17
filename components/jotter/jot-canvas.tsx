"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { getStroke } from "perfect-freehand";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Tip } from "@/components/ui/tooltip";
import { PersonAvatar } from "@/components/ui/identity";
import { PeopleCommand } from "@/components/ui/people-picker";
import { At, Cursor, Microphone, Sparkle, TaskCard, Eraser, FocusCenter, Hand, Image as ImageIcon, Minus, Pen, Plus, Redo, TextT, Trash, Undo } from "@/components/ui/icons";
import { uploadNoteImage } from "@/hooks/api/use-notes";
import { noteService, taskService } from "@/services";
import type { ApiTaskChip } from "@/lib/api/types";
import { useDirectory } from "@/lib/directory";
import { RichText, SuggestionCard, TaskCardView, TaskPicker, useTaskChips, type SuggestionDraft } from "./tasks";
import { RichEditor, type EditorHandle } from "./editor";
import { dictationSupported, useDictation } from "./dictation";
import {
  bounds,
  COLOR_NAMES,
  COLORS,
  MAX_ZOOM,
  MIN_ZOOM,
  nearInk,
  newId,
  TEXT_LABEL,
  TEXT_PX,
  type Content,
  type ImageItem,
  type InkColor,
  type InkItem,
  type Item,
  type Suggestion,
  type TextItem,
  type TextSize,
  type View,
  taskKeys,
  textHash,
} from "./model";

type Tool = "select" | "hand" | "text" | "pen" | "highlight" | "eraser" | "person" | "task";

const TOOLS: { id: Tool; label: string; key: string; icon: ReactNode }[] = [
  { id: "select", label: "Select and move", key: "V", icon: <Cursor size={17} /> },
  { id: "hand", label: "Pan", key: "H", icon: <Hand size={17} /> },
  { id: "text", label: "Text", key: "T", icon: <TextT size={17} /> },
  { id: "pen", label: "Pen", key: "P", icon: <Pen size={17} /> },
  { id: "highlight", label: "Highlighter", key: "M", icon: <HighlighterGlyph /> },
  { id: "eraser", label: "Eraser", key: "E", icon: <Eraser size={17} /> },
];
const PEN_COLORS: InkColor[] = ["ink", "accent", "blue", "green", "purple", "red"];
const MARKER_COLORS: InkColor[] = ["yellow", "green", "blue", "purple", "red", "accent"];
const PEN_SIZES = [2, 4, 8];
const MAX_HISTORY = 100;

/** A drawn stroke's outline, as an SVG path. */
function inkPath(i: InkItem): string {
  const pts: [number, number][] = [];
  for (let k = 0; k + 1 < i.points.length; k += 2) pts.push([i.points[k]!, i.points[k + 1]!]);
  const outline = getStroke(pts, {
    size: i.size,
    thinning: i.highlight ? 0 : 0.55,
    smoothing: 0.6,
    streamline: 0.45,
    simulatePressure: !i.highlight,
    last: true,
    start: { cap: true },
    end: { cap: true },
  });
  if (!outline.length) return "";
  const d = outline.reduce<(string | number)[]>(
    (acc, [x0, y0], k, arr) => {
      const [x1, y1] = arr[(k + 1) % arr.length]!;
      acc.push(x0!.toFixed(1), y0!.toFixed(1), ((x0! + x1!) / 2).toFixed(1), ((y0! + y1!) / 2).toFixed(1));
      return acc;
    },
    ["M", outline[0]![0]!.toFixed(1), outline[0]![1]!.toFixed(1), "Q"],
  );
  return d.join(" ") + " Z";
}
const pathCache = new WeakMap<InkItem, string>();
const cachedPath = (i: InkItem) => {
  let d = pathCache.get(i);
  if (d === undefined) {
    d = inkPath(i);
    pathCache.set(i, d);
  }
  return d;
};

/** Moves an item by (dx, dy) canvas units. */
function moved(i: Item, dx: number, dy: number): Item {
  if (i.type === "ink") return { ...i, points: i.points.map((v, k) => Math.round((v + (k % 2 ? dy : dx)) * 10) / 10) };
  return { ...i, x: i.x + dx, y: i.y + dy };
}

type Gesture =
  | { kind: "pan"; sx: number; sy: number; view: View; empty?: boolean }
  | { kind: "move"; id: string; sx: number; sy: number; before: Item[]; moved: boolean; caret?: number }
  | { kind: "resize"; id: string; sx: number; before: Item[]; w: number; ratio: number }
  | { kind: "draw"; points: number[] }
  | { kind: "erase"; before: Item[]; removed: boolean }
  | { kind: "pinch"; dist: number; cx: number; cy: number; view: View };

/**
 * The jotter's canvas: an endless page you can pan and zoom, with text,
 * pen and highlighter ink, pictures, and (on shared notes) people. Changes go
 * to `onChange` as they happen; the page saves them.
 */
export function JotCanvas({
  noteId,
  initial,
  readOnly,
  canTag,
  onChange,
}: {
  noteId: string;
  initial: Content;
  readOnly: boolean;
  /** People can be tagged on notes shared with the workspace. */
  canTag: boolean;
  onChange: (c: Content) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [items, setItems] = useState<Item[]>(initial.items);
  const [view, setView] = useState<View>(initial.view ?? { x: 0, y: 0, zoom: 1 });
  const [tool, setTool] = useState<Tool>(readOnly ? "hand" : "select");
  const [penColor, setPenColor] = useState<InkColor>("ink");
  const [markerColor, setMarkerColor] = useState<InkColor>("yellow");
  const [penSize, setPenSize] = useState(4);
  const [textSize, setTextSize] = useState<TextSize>("m");
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<InkItem | null>(null);
  // Where a picker opened on the page: tag a person, or place a task card.
  const [tagAt, setTagAt] = useState<{ sx: number; sy: number; x: number; y: number; kind: "person" | "task" } | null>(null);
  // The suggestion whose card is open, and where on screen.
  const [openSg, setOpenSg] = useState<{ item: string; s: Suggestion; sx: number; sy: number } | null>(null);
  const [creating, setCreating] = useState(false);
  const [space, setSpace] = useState(false);
  const [local, setLocal] = useState<Record<string, string>>({}); // pictures still uploading: item id → preview URL

  const [panning, setPanning] = useState(false);
  const [hist, setHist] = useState({ undo: 0, redo: 0 });

  // Handlers read the latest items and view from these; every change writes both.
  const itemsRef = useRef(items);
  const viewRef = useRef(view);
  useLayoutEffect(() => {
    itemsRef.current = items;
    viewRef.current = view;
  });
  const past = useRef<Item[][]>([]);
  const future = useRef<Item[][]>([]);
  const gesture = useRef<Gesture | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const textEls = useRef(new Map<string, HTMLElement>());
  const editBefore = useRef<Item[] | null>(null);
  // Where to put the caret when a text opens for editing (a character offset).
  const [caretAt, setCaretAt] = useState<number | null>(null);
  // The last click on empty canvas, to tell a double-click (which writes) from a pan.
  const lastTap = useRef<{ t: number; x: number; y: number } | null>(null);
  const editingRef = useRef<string | null>(null);
  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  });
  const syncHist = () => setHist({ undo: past.current.length, redo: future.current.length });

  /* ---------- Tasks: references, cards and suggestions ---------- */

  const router = useRouter();
  const dir = useDirectory();
  const keys = useMemo(() => taskKeys(items), [items]);
  const chips = useTaskChips(keys);
  const openTask = useCallback((c: ApiTaskChip) => router.push(`/p/${c.projectId}?task=${c.id}`), [router]);
  // Suggestions only count while the text is what they were made for.
  const suggestionsOf = (i: TextItem): Suggestion[] => (i.ai && i.ai.h === textHash(i.text) ? i.ai.s : []);
  // The AI reading your writing for tasks; on unless you turn it off.
  const [aiOn, setAiOn] = useState(() => {
    try {
      return localStorage.getItem("squircle.jotterSuggest") !== "off";
    } catch {
      return true;
    }
  });
  const [reading, setReading] = useState<Set<string>>(() => new Set());

  /* ---------- Dictation ---------- */

  // Spoken words go into the text being edited, at the cursor.
  const editorRef = useRef<EditorHandle>(null);
  const spokenQueue = useRef<string[]>([]);
  const dict = useDictation((phrase) => {
    if (editorRef.current) editorRef.current.insertSpoken(phrase);
    else spokenQueue.current.push(phrase); // the new text box is still opening
  });
  const [canDictate] = useState(dictationSupported);
  // Words that arrived before the text box was ready.
  useEffect(() => {
    if (!editing || !spokenQueue.current.length) return;
    const id = requestAnimationFrame(() => {
      for (const p of spokenQueue.current.splice(0)) editorRef.current?.insertSpoken(p);
    });
    return () => cancelAnimationFrame(id);
  }, [editing]);
  useEffect(() => {
    if (!dict.error) return;
    if (dict.error === "unsupported") {
      toast.error("Dictation works in Chrome, Edge and Safari.");
      return;
    }
    if (dict.error === "no-service" || dict.error === "language-not-supported") {
      toast.error("This browser can't turn speech into text (Arc and Brave leave that out). Dictation works in Chrome, Edge and Safari.", { duration: 8000 });
      return;
    }
    if (dict.error === "quiet") {
      toast("Dictation stopped after two quiet minutes.");
      return;
    }
    if (dict.error === "audio-capture") {
      toast.error("No microphone found. Plug one in or pick one in your computer's sound settings, then try again.");
      return;
    }
    // Say exactly what's blocking it: your choice for this site, or no permission yet.
    void (async () => {
      let state = "";
      try {
        state = (await navigator.permissions.query({ name: "microphone" as PermissionName })).state;
      } catch {}
      toast.error(
        state === "denied"
          ? "The microphone is blocked for this site. Click the icon at the left of the address bar, set Microphone to Allow, then reload."
          : "Squircle can't hear you. Allow the microphone when your browser asks, then try again.",
      );
    })();
  }, [dict.error]);
  const stopDictationRef = useRef(dict.stop);
  useEffect(() => {
    stopDictationRef.current = dict.stop;
  });

  // Pictures still uploading aren't saved.
  const emit = useCallback((next: Item[], v: View) => onChangeRef.current({ items: next.filter((i) => i.type !== "image" || i.image), view: v }), []);

  /** Make `next` the canvas, undoably (from `before`, or the current items). */
  const commit = useCallback(
    (next: Item[], before?: Item[]) => {
      past.current.push(before ?? itemsRef.current);
      if (past.current.length > MAX_HISTORY) past.current.shift();
      future.current = [];
      itemsRef.current = next;
      setItems(next);
      syncHist();
      emit(next, viewRef.current);
    },
    [emit],
  );

  const setViewSaved = useCallback(
    (v: View | ((v: View) => View)) => {
      const next = typeof v === "function" ? v(viewRef.current) : v;
      viewRef.current = next;
      setView(next);
      emit(itemsRef.current, next);
    },
    [emit],
  );

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return;
    future.current.push(itemsRef.current);
    itemsRef.current = prev;
    setItems(prev);
    setSelected(null);
    setEditing(null);
    syncHist();
    emit(prev, viewRef.current);
  }, [emit]);
  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(itemsRef.current);
    itemsRef.current = next;
    setItems(next);
    syncHist();
    emit(next, viewRef.current);
  }, [emit]);

  /** A change made for you (the AI's suggestions): saved, but not an undo step. */
  const patchQuiet = useCallback(
    (fn: (list: Item[]) => Item[]) => {
      const next = fn(itemsRef.current);
      itemsRef.current = next;
      setItems(next);
      emit(next, viewRef.current);
    },
    [emit],
  );

  // Read changed text for tasks a moment after you stop writing: only blocks
  // whose words changed since the last read, and never the one you're typing in.
  const busyReading = useRef(false);
  const failedReads = useRef(new Set<string>());
  useEffect(() => {
    if (readOnly || !aiOn) return;
    const due = items.filter(
      (i): i is TextItem => i.type === "text" && i.id !== editing && i.text.trim().length >= 12 && (!i.ai || i.ai.h !== textHash(i.text)) && !failedReads.current.has(textHash(i.text)),
    );
    if (!due.length) return;
    const t = setTimeout(async () => {
      if (busyReading.current) return;
      busyReading.current = true;
      let total = 0;
      // Long notes go in one request; the server reads them in parts.
      const batch = due
        .slice(0, 40)
        .filter((i) => (total += i.text.length) <= 40000)
        .map((i) => ({ id: i.id, text: i.text, h: textHash(i.text) }));
      setReading(new Set(batch.map((b) => b.id)));
      try {
        const found = await noteService.suggest(noteId, batch.map(({ id, text }) => ({ id, text })));
        patchQuiet((cur) =>
          cur.map((it) => {
            const b = batch.find((x) => x.id === it.id);
            // Changed while it was being read: it'll be read again.
            if (!b || it.type !== "text" || textHash(it.text) !== b.h) return it;
            const dismissed = it.ai?.x ?? [];
            const s = found.filter((sg) => sg.block === it.id && !dismissed.includes(sg.quote)).map((sg): Suggestion => ({ quote: sg.quote, start: sg.start, end: sg.end, title: sg.title, projectId: sg.projectId, startDate: sg.startDate, due: sg.due, priority: sg.priority, owner: sg.owner, why: sg.why }));
            return { ...it, ai: dismissed.length ? { h: b.h, s, x: dismissed } : { h: b.h, s } };
          }),
        );
      } catch {
        // Agents off, or the model failed: don't keep asking about the same words.
        batch.forEach((b) => failedReads.current.add(b.h));
      } finally {
        busyReading.current = false;
        setReading(new Set());
      }
    }, 2500);
    return () => clearTimeout(t);
  }, [items, editing, readOnly, aiOn, noteId, patchQuiet]);

  const dismissSuggestion = (itemId: string, sg: Suggestion) => {
    patchQuiet((cur) =>
      cur.map((it) => (it.id === itemId && it.type === "text" && it.ai ? { ...it, ai: { ...it.ai, s: it.ai.s.filter((x) => x.quote !== sg.quote), x: [...(it.ai.x ?? []), sg.quote] } } : it)),
    );
    setOpenSg(null);
  };

  /** Makes the task, then puts its reference right after the words it came from. */
  const createFromSuggestion = async (itemId: string, sg: Suggestion, d: SuggestionDraft) => {
    setCreating(true);
    try {
      let t = await taskService.create(d.projectId, d.title, d.owner.kind === "agent" ? d.owner.id : undefined);
      const change: Parameters<typeof taskService.update>[1] = {};
      if (d.priority) change.priority = d.priority;
      if (d.due) change.due = d.due;
      if (d.startDate) change.start = d.startDate;
      if (d.owner.kind === "person" && d.owner.id) change.owner = { kind: "person", id: d.owner.id };
      if (Object.keys(change).length) t = await taskService.update(t.id, change);
      const ref = ` #${t.key}`;
      commit(
        itemsRef.current.map((it) => {
          if (it.id !== itemId || it.type !== "text") return it;
          const end = it.text.slice(sg.start, sg.end) === sg.quote ? sg.end : it.text.indexOf(sg.quote) + sg.quote.length;
          if (end < sg.quote.length) return it;
          const text = it.text.slice(0, end) + ref + it.text.slice(end);
          const rest = (it.ai?.s ?? []).filter((x) => x.quote !== sg.quote).map((x) => (x.start >= end ? { ...x, start: x.start + ref.length, end: x.end + ref.length } : x));
          return { ...it, text, ai: { h: textHash(text), s: rest, ...(it.ai?.x ? { x: it.ai.x } : {}) } };
        }),
      );
      setOpenSg(null);
      toast.success(`Created ${t.key}`, { action: { label: "Open", onClick: () => router.push(`/p/${d.projectId}?task=${t.id}`) } });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setCreating(false);
    }
  };

  /* ---------- Coordinates and zoom ---------- */

  const toCanvas = useCallback((clientX: number, clientY: number) => {
    const r = wrapRef.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { sx: clientX - r.left, sy: clientY - r.top, x: (clientX - r.left - v.x) / v.zoom, y: (clientY - r.top - v.y) / v.zoom };
  }, []);

  const zoomAt = useCallback(
    (sx: number, sy: number, factor: number) =>
      setViewSaved((v) => {
        const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.zoom * factor));
        const wx = (sx - v.x) / v.zoom;
        const wy = (sy - v.y) / v.zoom;
        return { zoom, x: sx - wx * zoom, y: sy - wy * zoom };
      }),
    [setViewSaved],
  );

  const center = useCallback(() => {
    const r = wrapRef.current!.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (r.width / 2 - v.x) / v.zoom, y: (r.height / 2 - v.y) / v.zoom };
  }, []);

  /** Zoom and pan so everything on the page is in view. */
  const fit = useCallback(() => {
    const list = itemsRef.current;
    const r = wrapRef.current!.getBoundingClientRect();
    if (!list.length) return setViewSaved({ x: r.width / 2 - 200, y: r.height / 3, zoom: 1 });
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const i of list) {
      const b = bounds(i, (id) => textEls.current.get(id)?.offsetHeight);
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    }
    const pad = 80;
    const zoom = Math.min(2, Math.max(MIN_ZOOM, Math.min((r.width - pad * 2) / (maxX - minX || 1), (r.height - pad * 2 - 60) / (maxY - minY || 1))));
    setViewSaved({ zoom, x: (r.width - (maxX - minX) * zoom) / 2 - minX * zoom, y: (r.height - 60 - (maxY - minY) * zoom) / 2 - minY * zoom });
  }, [setViewSaved]);

  // A new page starts with its origin near the top left, like a sheet of paper.
  useLayoutEffect(() => {
    if (initial.view) {
      // A view saved on a bigger screen can leave everything off this one (nothing has its middle on screen): then show it all.
      const r = wrapRef.current!.getBoundingClientRect();
      const v = initial.view;
      const seen = initial.items.some((i) => {
        const b = bounds(i);
        // Its middle is on screen.
        const x = (b.x + b.w / 2) * v.zoom + v.x;
        const y = (b.y + b.h / 2) * v.zoom + v.y;
        return x > 0 && y > 0 && x < r.width && y < r.height;
      });
      if (!seen && initial.items.length) fit();
      return;
    }
    if (initial.items.length) fit();
    else {
      const r = wrapRef.current!.getBoundingClientRect();
      const v = { x: Math.round(r.width * 0.12), y: 96, zoom: 1 };
      viewRef.current = v;
      setView(v);
    }
    // Once, when the note opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Wheel: scroll pans, pinch (or ⌘/Ctrl + scroll) zooms around the pointer.
  useEffect(() => {
    const el = wrapRef.current!;
    const onWheel = (e: WheelEvent) => {
      if ((e.target as Element).closest("[data-scrolls]")) return;
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const r = el.getBoundingClientRect();
      // Trackpad pinches send small steps; a mouse wheel's big notches are capped so one click is one gentle step.
      if (e.ctrlKey || e.metaKey) zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(-Math.max(-40, Math.min(40, e.deltaY * unit)) * 0.0085));
      else setViewSaved((v) => ({ ...v, x: v.x - e.deltaX * unit, y: v.y - e.deltaY * unit }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt, setViewSaved]);

  /* ---------- Making things ---------- */

  const addText = useCallback(
    (x: number, y: number, text = "") => {
      const t: TextItem = { id: newId(), type: "text", x: Math.round(x), y: Math.round(y - TEXT_PX[textSize] * 0.75), w: 300, text, size: textSize, color: penColor === "ink" ? "ink" : penColor };
      editBefore.current = itemsRef.current;
      const next = [...itemsRef.current, t];
      itemsRef.current = next;
      setItems(next);
      setSelected(t.id);
      if (text) commit(next, editBefore.current);
      else {
        editingRef.current = t.id;
        setCaretAt(null);
        setEditing(t.id);
      }
    },
    [textSize, penColor, commit],
  );

  const addImages = useCallback(
    async (files: File[], at: { x: number; y: number }) => {
      const pics = files.filter((f) => /^image\/(png|jpeg|gif|webp)$/.test(f.type));
      if (!pics.length) {
        if (files.length) toast.error("Add a PNG, JPEG, GIF or WebP picture.");
        return;
      }
      for (const [n, file] of pics.entries()) {
        if (file.size > 10 << 20) {
          toast.error(`${file.name || "That picture"} is over 10 MB.`);
          continue;
        }
        const url = URL.createObjectURL(file);
        const size = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new window.Image();
          img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
          img.onerror = () => resolve({ w: 320, h: 240 });
          img.src = url;
        });
        const w = Math.min(420, size.w) / viewRef.current.zoom;
        const h = (w * size.h) / (size.w || 1);
        const item: ImageItem = { id: newId(), type: "image", x: Math.round(at.x - w / 2 + n * 24), y: Math.round(at.y - h / 2 + n * 24), w: Math.round(w), h: Math.round(h), image: "" };
        setLocal((l) => ({ ...l, [item.id]: url }));
        const before = itemsRef.current;
        const next = [...before, item];
        itemsRef.current = next;
        setItems(next);
        try {
          const id = await uploadNoteImage(noteId, file);
          commit(itemsRef.current.map((i) => (i.id === item.id ? { ...item, ...(i as ImageItem), image: id } : i)), before);
        } catch (e) {
          toast.error((e as Error).message);
          const left = itemsRef.current.filter((i) => i.id !== item.id);
          itemsRef.current = left;
          setItems(left);
        } finally {
          // Keep the preview until the saved picture has loaded, then let it go.
          setTimeout(() => {
            setLocal((l) => {
              const rest = { ...l };
              delete rest[item.id];
              return rest;
            });
            URL.revokeObjectURL(url);
          }, 4000);
        }
      }
    },
    [noteId, commit],
  );

  /* ---------- Pointer input ---------- */

  const finishEditing = useCallback(() => {
    const id = editingRef.current;
    if (!id) return;
    stopDictationRef.current();
    editingRef.current = null;
    setEditing(null);
    const t = itemsRef.current.find((i) => i.id === id) as TextItem | undefined;
    const before = editBefore.current ?? itemsRef.current;
    editBefore.current = null;
    if (!t || !t.text.trim()) {
      const next = itemsRef.current.filter((i) => i.id !== id);
      itemsRef.current = next;
      setItems(next);
      setSelected(null);
      if (before.some((i) => i.id === id)) commit(next, before); // an existing text was emptied
      else emit(next, viewRef.current);
      return;
    }
    const was = before.find((i) => i.id === id) as TextItem | undefined;
    if (!was || was.text !== t.text) commit(itemsRef.current, before);
  }, [commit, emit]);

  /** Opens a text for typing, with the caret where it was clicked (or at the end). */
  const startEditing = useCallback((id: string, caret?: number | null) => {
    editBefore.current = itemsRef.current;
    editingRef.current = id;
    setCaretAt(caret ?? null);
    setSelected(id);
    setEditing(id);
  }, []);

  const effective: Tool = readOnly ? "hand" : space ? "hand" : tool;

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button === 2) return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-ui]") || target.closest("textarea, [contenteditable='true']")) return;
    wrapRef.current!.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const p = toCanvas(e.clientX, e.clientY);

    // Two fingers: pinch to zoom and pan, whatever the tool.
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const r = wrapRef.current!.getBoundingClientRect();
      if (gesture.current?.kind === "draw") setDraft(null);
      gesture.current = { kind: "pinch", dist: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2 - r.left, cy: (a.y + b.y) / 2 - r.top, view: viewRef.current };
      return;
    }
    if (editingRef.current) finishEditing();
    setTagAt(null);
    setOpenSg(null);

    const itemId = target.closest<HTMLElement>("[data-item]")?.dataset.item;
    const handle = target.closest<HTMLElement>("[data-handle]")?.dataset.handle;

    if (e.button === 1 || effective === "hand") {
      gesture.current = { kind: "pan", sx: e.clientX, sy: e.clientY, view: viewRef.current };
      setPanning(true);
      return;
    }
    switch (effective) {
      case "select": {
        if (itemId && handle) {
          const it = itemsRef.current.find((i) => i.id === itemId)!;
          if (it.type === "image") gesture.current = { kind: "resize", id: itemId, sx: e.clientX, before: itemsRef.current, w: it.w, ratio: it.h / it.w };
          else if (it.type === "text") gesture.current = { kind: "resize", id: itemId, sx: e.clientX, before: itemsRef.current, w: it.w, ratio: 0 };
          return;
        }
        // A stroke is hit by being near its line, not its box.
        const hit =
          itemId ??
          [...itemsRef.current].reverse().find((i) => i.type === "ink" && nearInk(i, p.x, p.y, 6 / viewRef.current.zoom))?.id;
        if (hit) {
          setSelected(hit);
          gesture.current = { kind: "move", id: hit, sx: e.clientX, sy: e.clientY, before: itemsRef.current, moved: false, caret: caretOffset(e.clientX, e.clientY) };
          return;
        }
        setSelected(null);
        gesture.current = { kind: "pan", sx: e.clientX, sy: e.clientY, view: viewRef.current, empty: true };
      setPanning(true);
        return;
      }
      case "text": {
        const it = itemId ? itemsRef.current.find((i) => i.id === itemId) : undefined;
        if (it?.type === "text") {
          e.preventDefault();
          startEditing(it.id, caretOffset(e.clientX, e.clientY));
          return;
        }
        e.preventDefault();
        addText(p.x, p.y);
        return;
      }
      case "pen":
      case "highlight": {
        setSelected(null);
        const hl = effective === "highlight";
        gesture.current = { kind: "draw", points: [p.x, p.y] };
        setDraft({ id: "draft", type: "ink", points: [p.x, p.y], color: hl ? markerColor : penColor, size: (hl ? penSize * 4 + 8 : penSize) / viewRef.current.zoom, highlight: hl || undefined });
        return;
      }
      case "eraser":
        gesture.current = { kind: "erase", before: itemsRef.current, removed: false };
        erase(p.x, p.y);
        return;
      case "person":
      case "task": {
        if (effective === "person" && !canTag) return;
        const r = wrapRef.current!.getBoundingClientRect();
        setTagAt({ sx: Math.max(8, Math.min(p.sx, r.width - 310)), sy: Math.max(8, Math.min(p.sy, r.height - 320)), x: p.x, y: p.y, kind: effective });
        return;
      }
    }
  };

  const erase = (x: number, y: number) => {
    const g = gesture.current;
    if (g?.kind !== "erase") return;
    const r = 8 / viewRef.current.zoom;
    const next = itemsRef.current.filter((i) => !(i.type === "ink" && nearInk(i, x, y, r)));
    if (next.length !== itemsRef.current.length) {
      g.removed = true;
      itemsRef.current = next;
      setItems(next);
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = gesture.current;
    if (!g) return;
    const z = viewRef.current.zoom;
    switch (g.kind) {
      case "pinch": {
        if (pointers.current.size < 2) return;
        const [a, b] = [...pointers.current.values()] as [{ x: number; y: number }, { x: number; y: number }];
        const r = wrapRef.current!.getBoundingClientRect();
        const cx = (a.x + b.x) / 2 - r.left;
        const cy = (a.y + b.y) / 2 - r.top;
        const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, (g.view.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / (g.dist || 1)));
        const wx = (g.cx - g.view.x) / g.view.zoom;
        const wy = (g.cy - g.view.y) / g.view.zoom;
        setViewSaved({ zoom, x: cx - wx * zoom, y: cy - wy * zoom });
        return;
      }
      case "pan":
        setViewSaved({ ...g.view, x: g.view.x + e.clientX - g.sx, y: g.view.y + e.clientY - g.sy });
        return;
      case "move": {
        const dx = (e.clientX - g.sx) / z;
        const dy = (e.clientY - g.sy) / z;
        if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 3) return;
        g.moved = true;
        const next = g.before.map((i) => (i.id === g.id ? moved(i, dx, dy) : i));
        itemsRef.current = next;
        setItems(next);
        return;
      }
      case "resize": {
        const w = Math.max(g.ratio ? 40 : 80, Math.round(g.w + (e.clientX - g.sx) / z));
        const next = g.before.map((i) => (i.id !== g.id ? i : i.type === "image" ? { ...i, w, h: Math.round(w * g.ratio) } : i.type === "text" ? { ...i, w } : i));
        itemsRef.current = next;
        setItems(next);
        return;
      }
      case "draw": {
        const events = typeof e.nativeEvent.getCoalescedEvents === "function" ? e.nativeEvent.getCoalescedEvents() : [e.nativeEvent];
        for (const ev of events.length ? events : [e.nativeEvent]) {
          const p = toCanvas(ev.clientX, ev.clientY);
          const n = g.points.length;
          // Skip points closer than half a screen pixel: they add size, not shape.
          if (Math.hypot(p.x - g.points[n - 2]!, p.y - g.points[n - 1]!) * z < 0.5) continue;
          g.points.push(Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10);
        }
        setDraft((d) => d && { ...d, points: [...g.points] });
        return;
      }
      case "erase": {
        const p = toCanvas(e.clientX, e.clientY);
        erase(p.x, p.y);
        return;
      }
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    setPanning(false);
    const g = gesture.current;
    if (g?.kind === "pinch") {
      if (pointers.current.size === 0) gesture.current = null;
      else gesture.current = null;
      return;
    }
    gesture.current = null;
    if (!g) return;
    switch (g.kind) {
      case "move": {
        if (g.moved) {
          commit(itemsRef.current, g.before);
          return;
        }
        // A click (not a drag) on a text opens it for typing, where you clicked; on a task card, opens the task.
        const it = itemsRef.current.find((i) => i.id === g.id);
        if (it?.type === "text" && !readOnly) startEditing(it.id, g.caret);
        if (it?.type === "task") {
          const chip = chips.get(it.taskKey.toUpperCase());
          if (chip) openTask(chip);
        }
        return;
      }
      case "pan": {
        if (!g.empty || readOnly || Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 4) {
          lastTap.current = null;
          return;
        }
        const now = performance.now();
        const last = lastTap.current;
        if (last && now - last.t < 450 && Math.hypot(e.clientX - last.x, e.clientY - last.y) < 10) {
          lastTap.current = null;
          const p = toCanvas(e.clientX, e.clientY);
          addText(p.x, p.y);
        } else lastTap.current = { t: now, x: e.clientX, y: e.clientY };
        return;
      }
      case "resize":
        commit(itemsRef.current, g.before);
        return;
      case "erase":
        if (g.removed) commit(itemsRef.current, g.before);
        return;
      case "draw":
        if (draft) commit([...itemsRef.current, { ...draft, id: newId(), points: g.points }]);
        setDraft(null);
        return;
    }
  };

  /** The character under the pointer in a text, so editing starts there. */
  const caretOffset = (x: number, y: number): number | undefined => {
    const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null };
    let node: Node | null = null;
    let offset = 0;
    const c = doc.caretPositionFromPoint?.(x, y);
    if (c) [node, offset] = [c.offsetNode, c.offset];
    else {
      const r = document.caretRangeFromPoint?.(x, y);
      if (r) [node, offset] = [r.startContainer, r.startOffset];
    }
    if (!node || node.nodeType !== Node.TEXT_NODE) return undefined;
    // Each run of text knows where it starts in the raw text; a chip counts as its whole "#SQ-12".
    const run = node.parentElement?.closest<HTMLElement>("[data-at]");
    if (!run?.closest("[data-text]")) return undefined;
    const at = Number(run.dataset.at);
    return run.dataset.len ? at + Number(run.dataset.len) : at + offset;
  };

  /** Start dictating into the text being edited, or into a new one in the middle of the view; or stop. */
  const toggleDictation = useCallback(() => {
    if (readOnly) return;
    if (dict.listening) return dict.stop();
    if (!editingRef.current) {
      const c = center();
      addText(c.x - 150, c.y);
    }
    dict.start();
  }, [readOnly, dict, center, addText]);

  /* ---------- Keyboard, paste and drop ---------- */

  const removeSelected = useCallback(() => {
    if (!selected) return;
    commit(itemsRef.current.filter((i) => i.id !== selected));
    setSelected(null);
  }, [selected, commit]);

  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const down = (e: KeyboardEvent) => {
      // A real dialog over the page takes the keys; the canvas's own cards (data-ui) don't.
      if (typing(e.target) || document.querySelector("[role=dialog]:not([data-ui])")) return;
      const mod = e.metaKey || e.ctrlKey;
      if (e.key === " " && !e.repeat) {
        setSpace(true);
        e.preventDefault();
        return;
      }
      if (mod && e.key.toLowerCase() === "z" && !readOnly) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y" && !readOnly) {
        e.preventDefault();
        redo();
        return;
      }
      if (mod && e.key === "0") {
        e.preventDefault();
        const r = wrapRef.current!.getBoundingClientRect();
        zoomAt(r.width / 2, r.height / 2, 1 / viewRef.current.zoom);
        return;
      }
      if (mod || e.altKey) return;
      if (e.key === "Escape") {
        setSelected(null);
        setTagAt(null);
        setOpenSg(null);
        if (!readOnly) setTool("select");
        return;
      }
      if ((e.key === "Backspace" || e.key === "Delete") && !readOnly) {
        removeSelected();
        return;
      }
      if (e.key === "!" || (e.shiftKey && e.key === "1")) return fit();
      if (e.key === "=" || e.key === "+") {
        const r = wrapRef.current!.getBoundingClientRect();
        return zoomAt(r.width / 2, r.height / 2, 1.25);
      }
      if (e.key === "-") {
        const r = wrapRef.current!.getBoundingClientRect();
        return zoomAt(r.width / 2, r.height / 2, 0.8);
      }
      if (readOnly) return;
      const t = TOOLS.find((x) => x.key.toLowerCase() === e.key.toLowerCase());
      if (t) setTool(t.id);
      else if (e.key === "@" && canTag) setTool("person");
      else if (e.key.toLowerCase() === "k") setTool("task");
      else if (e.key.toLowerCase() === "d") toggleDictation();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === " ") setSpace(false);
    };
    const paste = (e: ClipboardEvent) => {
      if (readOnly || typing(e.target)) return;
      const files = [...(e.clipboardData?.files ?? [])];
      if (files.length) {
        e.preventDefault();
        void addImages(files, center());
        return;
      }
      const text = e.clipboardData?.getData("text/plain")?.trim();
      if (text) {
        e.preventDefault();
        const c = center();
        addText(c.x - 150, c.y, text.slice(0, 20000));
      }
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("paste", paste);
    };
  }, [readOnly, canTag, undo, redo, zoomAt, fit, removeSelected, addImages, addText, center, toggleDictation]);

  const fileInput = useRef<HTMLInputElement>(null);
  const selectedItem = items.find((i) => i.id === selected);
  const editingItem = items.find((i) => i.id === editing) as TextItem | undefined;
  const styleTarget = (editingItem ?? (selectedItem?.type === "text" ? selectedItem : undefined)) as TextItem | undefined;

  const restyle = (patch: Partial<TextItem>) => {
    if (!styleTarget) return;
    const next = itemsRef.current.map((i) => (i.id === styleTarget.id ? { ...(i as TextItem), ...patch } : i));
    if (editing) {
      itemsRef.current = next;
      setItems(next);
    } else commit(next);
  };

  const cursor =
    effective === "hand" ? (panning ? "grabbing" : "grab") : effective === "text" ? "text" : effective === "pen" || effective === "highlight" || effective === "person" || effective === "task" ? "crosshair" : effective === "eraser" ? "cell" : "default";

  return (
    <div
      ref={wrapRef}
      className="relative h-full w-full touch-none select-none overflow-hidden bg-bg outline-none"
      style={{ cursor }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDragOver={(e) => {
        if (!readOnly && e.dataTransfer.types.includes("Files")) e.preventDefault();
      }}
      onDrop={(e) => {
        if (readOnly) return;
        e.preventDefault();
        const p = toCanvas(e.clientX, e.clientY);
        void addImages([...e.dataTransfer.files], p);
      }}
    >
      {/* Everything on the page, in canvas units. */}
      <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})` }}>
        <svg className="pointer-events-none absolute left-0 top-0 overflow-visible" width="1" height="1" aria-hidden>
          {items.map((i) =>
            i.type === "ink" ? (
              <path key={i.id} d={cachedPath(i)} fill={COLORS[i.color]} opacity={i.highlight ? 0.32 : 1} style={i.highlight ? { mixBlendMode: "multiply" } : undefined} />
            ) : null,
          )}
          {draft && <path d={inkPath(draft)} fill={COLORS[draft.color]} opacity={draft.highlight ? 0.32 : 1} />}
          {selectedItem?.type === "ink" &&
            (() => {
              const b = bounds(selectedItem);
              return <rect x={b.x - 4} y={b.y - 4} width={b.w + 8} height={b.h + 8} rx={6} fill="none" stroke="var(--accent)" strokeWidth={1.5 / view.zoom} strokeDasharray={`${4 / view.zoom} ${3 / view.zoom}`} />;
            })()}
        </svg>
        {items.map((i) => {
          if (i.type === "ink") return null;
          const isSel = selected === i.id && !readOnly;
          if (i.type === "text") {
            const isEditing = editing === i.id;
            const style = { left: i.x, top: i.y, width: i.w, fontSize: TEXT_PX[i.size], color: COLORS[i.color], lineHeight: i.size === "xl" ? 1.2 : 1.45, fontWeight: i.size === "xl" ? 650 : i.size === "l" ? 560 : undefined, letterSpacing: i.size === "xl" ? "-0.02em" : undefined };
            return (
              <div
                key={i.id}
                data-item={i.id}
                ref={(el) => {
                  if (el) textEls.current.set(i.id, el);
                  else textEls.current.delete(i.id);
                }}
                className={cn(
                  "absolute rounded-[6px] px-1.5 py-0.5",
                  isSel && !isEditing && "ring-[1.5px] ring-accent/70",
                  effective === "select" && !readOnly && "cursor-move",
                  reading.has(i.id) && !isEditing && "ai-reading",
                )}
                style={style}
              >
                {isEditing ? (
                  <RichEditor
                    handle={editorRef}
                    caret={caretAt}
                    chips={chips}
                    value={i.text}
                    onChange={(text) => {
                      const next = itemsRef.current.map((x) => (x.id === i.id ? { ...(x as TextItem), text } : x));
                      itemsRef.current = next;
                      setItems(next);
                    }}
                    onDone={finishEditing}
                  />
                ) : (
                  <p data-text className="min-h-[1em] whitespace-pre-wrap [overflow-wrap:anywhere]">
                    <RichText
                      text={i.text}
                      chips={chips}
                      suggestions={readOnly ? [] : suggestionsOf(i)}
                      activeQuote={openSg?.item === i.id ? openSg.s.quote : null}
                      onChip={openTask}
                      onSuggestion={(sg, el) => {
                        const r = wrapRef.current!.getBoundingClientRect();
                        const b = el.getBoundingClientRect();
                        // Just under the words, or just above them when there's no room below, so
                        // the card never covers what it came from. (It's 360 wide, about 360 tall.)
                        const below = b.bottom - r.top + 10;
                        const above = b.top - r.top - 10 - 360;
                        const sy = below + 360 <= r.height - 12 ? below : above >= 12 ? above : Math.max(12, r.height - 372);
                        setOpenSg({ item: i.id, s: sg, sx: Math.max(12, Math.min(b.left - r.left - 8, r.width - 372)), sy });
                      }}
                    />
                  </p>
                )}
                {isSel && !isEditing && <span data-handle="width" className="absolute -right-1 top-1/2 h-5 w-1.5 -translate-y-1/2 cursor-ew-resize rounded-full bg-accent" style={{ transform: `translateY(-50%) scale(${1 / view.zoom})` }} />}
              </div>
            );
          }
          if (i.type === "image") {
            const src = local[i.id] ?? (i.image ? `/api/note-images/${i.image}` : "");
            return (
              <div key={i.id} data-item={i.id} className={cn("absolute", effective === "select" && !readOnly && "cursor-move")} style={{ left: i.x, top: i.y, width: i.w, height: i.h }}>
                {src && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={src} alt="" draggable={false} className={cn("size-full rounded-[10px] object-cover", !i.image && "opacity-60")} />
                )}
                {isSel && (
                  <>
                    <span className="pointer-events-none absolute -inset-[3px] rounded-[12px] ring-[1.5px] ring-accent/70" />
                    <span
                      data-handle="resize"
                      className="absolute -bottom-1.5 -right-1.5 size-3 cursor-nwse-resize rounded-full bg-bg ring-[1.5px] ring-accent"
                      style={{ transform: `scale(${1 / view.zoom})` }}
                    />
                  </>
                )}
              </div>
            );
          }
          if (i.type === "task")
            return (
              <div
                key={i.id}
                data-item={i.id}
                ref={(el) => {
                  if (el) textEls.current.set(i.id, el);
                  else textEls.current.delete(i.id);
                }}
                className={cn("absolute", effective === "select" && "cursor-pointer")}
                style={{ left: i.x, top: i.y, width: i.w }}
              >
                <TaskCardView chip={chips.get(i.taskKey.toUpperCase())} missingKey={i.taskKey} selected={isSel} />
              </div>
            );
          return (
            <div
              key={i.id}
              data-item={i.id}
              className={cn("absolute flex h-[30px] items-center gap-1.5 whitespace-nowrap rounded-full bg-accent-soft py-1 pl-1 pr-3 text-[13px] font-medium text-accent-ink", isSel && "ring-[1.5px] ring-accent/70", effective === "select" && !readOnly && "cursor-move")}
              style={{ left: i.x, top: i.y }}
            >
              <PersonAvatar user={{ id: i.userId, name: i.name }} size={22} />@{i.name}
            </div>
          );
        })}
      </div>

      {/* A blank page says what it's for, then gets out of the way. */}
      <AnimatePresence>
        {!items.length && !draft && !readOnly && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-3 pb-16 text-center"
          >
            <p className="text-[15px] text-ghost">Double-click anywhere to start</p>
            <p className="text-[12px] text-ghost/80">or press P to draw · drop in a picture</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tagging someone: pick a person where you clicked. */}
      <AnimatePresence>
        {tagAt && (
          <motion.div
            data-ui
            data-scrolls
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className={cn("absolute z-20 overflow-hidden rounded-[14px] bg-float", tagAt.kind === "task" ? "w-[290px]" : "w-[260px]")}
            style={{ left: tagAt.sx, top: tagAt.sy }}
          >
            {tagAt.kind === "task" ? (
              <TaskPicker
                onClose={() => setTagAt(null)}
                onPick={(c) => {
                  commit([...itemsRef.current, { id: newId(), type: "task", x: Math.round(tagAt.x), y: Math.round(tagAt.y - 20), w: 280, taskKey: c.key }]);
                  setTagAt(null);
                  setTool("select");
                }}
                className="w-[290px]"
              />
            ) : (
              <PeopleCommand
                agents={false}
                placeholder="Tag someone…"
                onPick={(c) => {
                  if (c.kind !== "person" || !c.person) return;
                  commit([...itemsRef.current, { id: newId(), type: "person", x: Math.round(tagAt.x), y: Math.round(tagAt.y - 15), userId: c.person.id, name: c.person.name }]);
                  setTagAt(null);
                  setTool("select");
                }}
              />
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dictating: what it hears, live, and a way to stop. */}
      <AnimatePresence>
        {dict.listening && (
          <motion.div
            data-ui
            initial={{ opacity: 0, y: 8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 520, damping: 40 }}
            className="absolute bottom-[max(76px,calc(env(safe-area-inset-bottom)+60px))] left-1/2 z-30 flex h-11 max-w-[min(560px,calc(100%-24px))] -translate-x-1/2 items-center gap-3 rounded-full bg-bg pl-4 pr-1.5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_14px_36px_-10px_rgb(0_0_0/0.16)] dark:bg-float"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault(); // keep the cursor in the text
            }}
          >
            <Waveform active={dict.speaking} />
            <span aria-live="polite" className={cn("min-w-[120px] truncate text-[13px]", dict.interim ? "text-muted" : "text-faint")}>
              {dict.interim ? dict.interim.slice(-80) : "Listening… say “new line” or “full stop” for punctuation"}
            </span>
            <button type="button" onClick={dict.stop} className="h-8 shrink-0 rounded-full bg-hover px-3.5 text-[13px] font-medium text-ink transition-colors hover:bg-selected">
              Done
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* A suggested task, ready to create. */}
      <AnimatePresence>
        {openSg && (
          <div className="absolute z-30" style={{ left: openSg.sx, top: openSg.sy }} key={`${openSg.item}:${openSg.s.quote}`}>
            <SuggestionCard
              suggestion={openSg.s}
              busy={creating}
              onDismiss={() => dismissSuggestion(openSg.item, openSg.s)}
              onClose={() => setOpenSg(null)}
              onCreate={(d) => void createFromSuggestion(openSg.item, openSg.s, d)}
              pickOwner={(done) => (
                <div className="max-h-[260px] overflow-y-auto" data-scrolls>
                  <PeopleCommand
                    onPick={(c) => {
                      if (c.kind === "person" && c.person) done({ kind: "person", id: c.person.id, name: c.person.name, avatarVersion: c.person.avatarVersion });
                      else if (c.kind === "agent") {
                        const a = dir.agents.find((x) => x.name === c.name);
                        if (a) done({ kind: "agent", id: a.id, name: a.name });
                      } else done({ kind: "none" });
                    }}
                    unassign
                  />
                </div>
              )}
            />
          </div>
        )}
      </AnimatePresence>

      {/* Tools. */}
      {!readOnly && (
        <div data-ui className="pointer-events-none absolute inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom))] flex flex-col items-center gap-2 px-3">
          <AnimatePresence mode="popLayout">
            {(effective === "pen" || effective === "highlight") && (
              <Tray key="pen">
                {(effective === "highlight" ? MARKER_COLORS : PEN_COLORS).map((c) => (
                  <Swatch key={c} color={c} on={(effective === "highlight" ? markerColor : penColor) === c} onClick={() => (effective === "highlight" ? setMarkerColor(c) : setPenColor(c))} />
                ))}
                <span className="mx-1 h-4 w-px bg-rule" />
                {PEN_SIZES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-label={`${s === 2 ? "Fine" : s === 4 ? "Medium" : "Thick"} line`}
                    aria-pressed={penSize === s}
                    onClick={() => setPenSize(s)}
                    className={cn("flex size-7 items-center justify-center rounded-full transition-colors", penSize === s ? "bg-selected" : "hover:bg-hover")}
                  >
                    <span className="rounded-full bg-ink" style={{ width: s + 2, height: s + 2 }} />
                  </button>
                ))}
              </Tray>
            )}
            {styleTarget && effective !== "pen" && effective !== "highlight" && (
              <Tray key="text">
                {(Object.keys(TEXT_PX) as TextSize[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={styleTarget.size === s}
                    onPointerDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setTextSize(s);
                      restyle({ size: s });
                    }}
                    className={cn("h-7 rounded-full px-2.5 text-[12px] transition-colors", styleTarget.size === s ? "bg-selected font-medium text-ink" : "text-muted hover:bg-hover hover:text-ink")}
                  >
                    {TEXT_LABEL[s]}
                  </button>
                ))}
                <span className="mx-1 h-4 w-px bg-rule" />
                {PEN_COLORS.map((c) => (
                  <Swatch key={c} color={c} on={styleTarget.color === c} onClick={() => restyle({ color: c })} keepFocus />
                ))}
              </Tray>
            )}
            {selectedItem && !editing && selectedItem.type !== "text" && effective === "select" && (
              <Tray key="sel">
                <button type="button" onClick={removeSelected} className="flex h-7 items-center gap-1.5 rounded-full px-2.5 text-[12px] text-muted transition-colors hover:bg-hover hover:text-ink">
                  <Trash size={14} /> Delete
                </button>
              </Tray>
            )}
          </AnimatePresence>
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-full bg-float/90 p-1 backdrop-blur-md">
            {TOOLS.map((t) => (
              <ToolButton key={t.id} label={`${t.label} (${t.key})`} on={tool === t.id} onClick={() => setTool(t.id)}>
                {t.icon}
              </ToolButton>
            ))}
            <span className="mx-0.5 h-4 w-px bg-rule" />
            <ToolButton
              label={aiOn ? (reading.size ? "Reading your notes for tasks…" : "Suggesting tasks as you write (click to stop)") : "Suggest tasks as I write"}
              on={false}
              onClick={() => {
                const next = !aiOn;
                setAiOn(next);
                try {
                  localStorage.setItem("squircle.jotterSuggest", next ? "on" : "off");
                } catch {}
              }}
            >
              <motion.span
                className={cn("flex", aiOn ? "text-accent" : "text-faint")}
                animate={reading.size ? { opacity: [1, 0.35, 1] } : { opacity: 1 }}
                transition={reading.size ? { repeat: Infinity, duration: 1.4 } : undefined}
              >
                <Sparkle size={17} />
              </motion.span>
            </ToolButton>
            <ToolButton
              label={!canDictate ? "Dictation works in Chrome, Edge and Safari" : dict.listening ? "Stop dictating (D)" : "Dictate (D)"}
              on={false}
              live={dict.listening}
              keepFocus
              disabled={!canDictate}
              onClick={toggleDictation}
            >
              <Microphone size={17} />
            </ToolButton>
            <ToolButton label="Add a picture" on={false} onClick={() => fileInput.current?.click()}>
              <ImageIcon size={17} />
            </ToolButton>
            <ToolButton label="Place a task card (K)" on={tool === "task"} onClick={() => setTool("task")}>
              <TaskCard size={17} />
            </ToolButton>
            <ToolButton label={canTag ? "Tag someone (@)" : "Share the note to tag people"} on={tool === "person"} disabled={!canTag} onClick={() => setTool("person")}>
              <At size={17} />
            </ToolButton>
            <input
              ref={fileInput}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              multiple
              hidden
              onChange={(e) => {
                void addImages([...(e.target.files ?? [])], center());
                e.target.value = "";
              }}
            />
          </div>
        </div>
      )}

      {/* Undo and zoom, in the corners. */}
      <div data-ui className="absolute bottom-[max(16px,env(safe-area-inset-bottom))] left-3 flex items-center gap-0.5 rounded-full bg-transparent p-1 text-faint opacity-60 transition-opacity hover:opacity-100 max-sm:bottom-[84px]">
        {!readOnly && (
          <>
            <ToolButton label="Undo (⌘Z)" on={false} small disabled={!hist.undo} onClick={undo}>
              <Undo size={15} />
            </ToolButton>
            <ToolButton label="Redo (⇧⌘Z)" on={false} small disabled={!hist.redo} onClick={redo}>
              <Redo size={15} />
            </ToolButton>
            <span className="mx-0.5 h-4 w-px bg-rule" />
          </>
        )}
        <ToolButton label="Zoom out (−)" on={false} small onClick={() => zoomAt((wrapRef.current?.clientWidth ?? 0) / 2, (wrapRef.current?.clientHeight ?? 0) / 2, 0.8)}>
          <Minus size={15} />
        </ToolButton>
        <Tip label="Back to 100% (⌘0)">
          <button
            type="button"
            onClick={() => zoomAt((wrapRef.current?.clientWidth ?? 0) / 2, (wrapRef.current?.clientHeight ?? 0) / 2, 1 / view.zoom)}
            className="h-7 min-w-[48px] rounded-[8px] px-1.5 text-[12px] tabular-nums text-muted transition-colors hover:bg-hover hover:text-ink"
          >
            {Math.round(view.zoom * 100)}%
          </button>
        </Tip>
        <ToolButton label="Zoom in (+)" on={false} small onClick={() => zoomAt((wrapRef.current?.clientWidth ?? 0) / 2, (wrapRef.current?.clientHeight ?? 0) / 2, 1.25)}>
          <Plus size={15} />
        </ToolButton>
        <ToolButton label="Show everything (⇧1)" on={false} small onClick={fit}>
          <FocusCenter size={15} />
        </ToolButton>
      </div>
    </div>
  );
}

function ToolButton({
  label,
  on,
  onClick,
  children,
  disabled,
  small,
  live,
  keepFocus,
}: {
  label: string;
  on: boolean;
  onClick: () => void;
  children: ReactNode;
  disabled?: boolean;
  small?: boolean;
  /** Something running (dictation): a soft accent glow instead of the selected-tool fill. */
  live?: boolean;
  /** Don't take the focus (so the text being edited keeps its cursor). */
  keepFocus?: boolean;
}) {
  return (
    <Tip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={on || live}
        disabled={disabled}
        onPointerDown={keepFocus ? (e) => e.preventDefault() : undefined}
        onClick={onClick}
        className={cn(
          "relative inline-flex items-center justify-center rounded-[10px] transition-colors disabled:opacity-35",
          small ? "size-7 rounded-full" : "size-9 rounded-full",
          live ? "text-accent-ink" : on ? "text-ink" : "text-muted hover:text-ink",
        )}
      >
        {live && (
          <motion.span
            className="absolute inset-0 rounded-full bg-accent-soft"
            animate={{ scale: [1, 1.08, 1] }}
            transition={{ repeat: Infinity, duration: 1.6, ease: "easeInOut" }}
          />
        )}
        {on && <motion.span layoutId="jot-tool" className="absolute inset-0 rounded-full bg-bg dark:bg-selected" transition={{ type: "spring", stiffness: 520, damping: 38 }} />}
        <span className="relative">{children}</span>
      </button>
    </Tip>
  );
}

function Tray({ children }: { children: ReactNode }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 4, scale: 0.98 }}
      transition={{ type: "spring", stiffness: 520, damping: 40 }}
      className="pointer-events-auto flex items-center gap-0.5 rounded-full bg-float/90 p-1 backdrop-blur-md"
    >
      {children}
    </motion.div>
  );
}

function Swatch({ color, on, onClick, keepFocus }: { color: InkColor; on: boolean; onClick: () => void; keepFocus?: boolean }) {
  return (
    <button
      type="button"
      aria-label={COLOR_NAMES[color]}
      aria-pressed={on}
      onPointerDown={keepFocus ? (e) => e.preventDefault() : undefined}
      onClick={onClick}
      className={cn("flex size-7 items-center justify-center rounded-full transition-colors", on ? "bg-selected" : "hover:bg-hover")}
    >
      <span className="size-3.5 rounded-full" style={{ background: COLORS[color] }} />
    </button>
  );
}

function HighlighterGlyph() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m9 11-5 5v3h3l5-5" />
      <path d="m15.5 4.5 4 4L13 15l-4-4 6.5-6.5Z" />
      <path d="M3 21h8" />
    </svg>
  );
}

/** Five soft bars that move while you're speaking and rest while you pause. */
function Waveform({ active }: { active: boolean }) {
  return (
    <span aria-hidden className="flex h-4 shrink-0 items-center gap-[3px]">
      {[0.55, 0.9, 0.7, 1, 0.6].map((h, i) => (
        <motion.span
          key={i}
          className="w-[3px] rounded-full bg-accent"
          animate={active ? { height: [`${h * 40}%`, `${h * 100}%`, `${h * 50}%`] } : { height: "22%" }}
          transition={active ? { repeat: Infinity, repeatType: "mirror", duration: 0.5 + i * 0.07, ease: "easeInOut" } : { duration: 0.3 }}
        />
      ))}
    </span>
  );
}

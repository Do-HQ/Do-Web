"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { getStroke } from "perfect-freehand";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Tip } from "@/components/ui/tooltip";
import { PersonAvatar } from "@/components/ui/identity";
import { PeopleCommand } from "@/components/ui/people-picker";
import { At, Cursor, Eraser, FocusCenter, Hand, Image as ImageIcon, Minus, Notebook, Pen, Plus, Redo, TextT, Trash, Undo } from "@/components/ui/icons";
import { uploadNoteImage } from "@/hooks/api/use-notes";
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
  type TextItem,
  type TextSize,
  type View,
} from "./model";

type Tool = "select" | "hand" | "text" | "pen" | "highlight" | "eraser" | "person";

const TOOLS: { id: Tool; label: string; key: string; icon: ReactNode }[] = [
  { id: "select", label: "Select and move", key: "V", icon: <Cursor size={17} /> },
  { id: "hand", label: "Pan", key: "H", icon: <Hand size={17} /> },
  { id: "text", label: "Text", key: "T", icon: <TextT size={17} /> },
  { id: "pen", label: "Pen", key: "P", icon: <Pen size={17} /> },
  { id: "highlight", label: "Highlighter", key: "M", icon: <HighlighterGlyph /> },
  { id: "eraser", label: "Eraser", key: "E", icon: <Eraser size={17} /> },
];
const PEN_COLORS: InkColor[] = ["ink", "accent", "blue", "green", "purple", "red"];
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
  | { kind: "pan"; sx: number; sy: number; view: View }
  | { kind: "move"; id: string; sx: number; sy: number; before: Item[]; moved: boolean }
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
  const [penSize, setPenSize] = useState(4);
  const [textSize, setTextSize] = useState<TextSize>("m");
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState<InkItem | null>(null);
  const [tagAt, setTagAt] = useState<{ sx: number; sy: number; x: number; y: number } | null>(null);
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
  const onChangeRef = useRef(onChange);
  useLayoutEffect(() => {
    onChangeRef.current = onChange;
  });
  const syncHist = () => setHist({ undo: past.current.length, redo: future.current.length });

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
    if (initial.view) return;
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
      else setEditing(t.id);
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
    const id = editing;
    if (!id) return;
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
  }, [editing, commit, emit]);

  const effective: Tool = readOnly ? "hand" : space ? "hand" : tool;

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button === 2) return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-ui]") || target.closest("textarea")) return;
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
    if (editing) finishEditing();
    setTagAt(null);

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
          gesture.current = { kind: "move", id: hit, sx: e.clientX, sy: e.clientY, before: itemsRef.current, moved: false };
          return;
        }
        setSelected(null);
        gesture.current = { kind: "pan", sx: e.clientX, sy: e.clientY, view: viewRef.current };
      setPanning(true);
        return;
      }
      case "text": {
        const it = itemId ? itemsRef.current.find((i) => i.id === itemId) : undefined;
        if (it?.type === "text") {
          editBefore.current = itemsRef.current;
          setSelected(it.id);
          setEditing(it.id);
          return;
        }
        addText(p.x, p.y);
        return;
      }
      case "pen":
      case "highlight": {
        setSelected(null);
        const hl = effective === "highlight";
        gesture.current = { kind: "draw", points: [p.x, p.y] };
        setDraft({ id: "draft", type: "ink", points: [p.x, p.y], color: penColor, size: (hl ? penSize * 4 + 8 : penSize) / viewRef.current.zoom, highlight: hl || undefined });
        return;
      }
      case "eraser":
        gesture.current = { kind: "erase", before: itemsRef.current, removed: false };
        erase(p.x, p.y);
        return;
      case "person":
        if (!canTag) return;
        {
          const r = wrapRef.current!.getBoundingClientRect();
          setTagAt({ sx: Math.max(8, Math.min(p.sx, r.width - 270)), sy: Math.max(8, Math.min(p.sy, r.height - 300)), x: p.x, y: p.y });
        }
        return;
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
      case "move":
        if (g.moved) commit(itemsRef.current, g.before);
        return;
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

  const onDoubleClick = (e: React.MouseEvent) => {
    if (readOnly || effective !== "select") return;
    const target = e.target as HTMLElement;
    if (target.closest("[data-ui]")) return;
    const itemId = target.closest<HTMLElement>("[data-item]")?.dataset.item;
    const it = itemId ? itemsRef.current.find((i) => i.id === itemId) : undefined;
    if (it?.type === "text") {
      editBefore.current = itemsRef.current;
      setSelected(it.id);
      setEditing(it.id);
      return;
    }
    if (!itemId) {
      const p = toCanvas(e.clientX, e.clientY);
      addText(p.x, p.y);
    }
  };

  /* ---------- Keyboard, paste and drop ---------- */

  const removeSelected = useCallback(() => {
    if (!selected) return;
    commit(itemsRef.current.filter((i) => i.id !== selected));
    setSelected(null);
  }, [selected, commit]);

  useEffect(() => {
    const typing = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
    const down = (e: KeyboardEvent) => {
      if (typing(e.target) || document.querySelector("[role=dialog]")) return;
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
  }, [readOnly, canTag, undo, redo, zoomAt, fit, removeSelected, addImages, addText, center]);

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

  const dots = 22 * view.zoom;
  const cursor =
    effective === "hand" ? (panning ? "grabbing" : "grab") : effective === "text" ? "text" : effective === "pen" || effective === "highlight" || effective === "person" ? "crosshair" : effective === "eraser" ? "cell" : "default";

  return (
    <div
      ref={wrapRef}
      className="relative h-full w-full touch-none select-none overflow-hidden bg-bg outline-none"
      style={{
        cursor,
        backgroundImage: view.zoom > 0.3 ? "radial-gradient(circle, var(--rule) 1px, transparent 1.3px)" : undefined,
        backgroundSize: `${dots}px ${dots}px`,
        backgroundPosition: `${view.x}px ${view.y}px`,
      }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onDoubleClick={onDoubleClick}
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
                className={cn("absolute rounded-[6px] px-1.5 py-0.5", isSel && !isEditing && "ring-[1.5px] ring-accent/70", effective === "select" && !readOnly && "cursor-move")}
                style={style}
              >
                {isEditing ? (
                  <AutoTextarea
                    value={i.text}
                    onChange={(text) => {
                      const next = itemsRef.current.map((x) => (x.id === i.id ? { ...(x as TextItem), text } : x));
                      itemsRef.current = next;
                      setItems(next);
                    }}
                    onDone={finishEditing}
                  />
                ) : (
                  <p className="min-h-[1em] whitespace-pre-wrap [overflow-wrap:anywhere]">{i.text}</p>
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
            <span className="flex size-12 rotate-[-4deg] items-center justify-center rounded-[14px] bg-bg text-muted ring-1 ring-rule">
              <Notebook size={22} />
            </span>
            <p className="text-[15px] font-medium text-ink">A blank page</p>
            <p className="max-w-[300px] text-pretty text-[13px] text-muted">
              Double-click anywhere to write. Press P to draw, drop in a picture, and scroll or pinch to move around.
            </p>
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
            className="absolute z-20 w-[260px] overflow-hidden rounded-[12px] bg-bg ring-1 ring-rule"
            style={{ left: tagAt.sx, top: tagAt.sy }}
          >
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
          </motion.div>
        )}
      </AnimatePresence>

      {/* Tools. */}
      {!readOnly && (
        <div data-ui className="pointer-events-none absolute inset-x-0 bottom-[max(16px,env(safe-area-inset-bottom))] flex flex-col items-center gap-2 px-3">
          <AnimatePresence mode="popLayout">
            {(effective === "pen" || effective === "highlight") && (
              <Tray key="pen">
                {PEN_COLORS.map((c) => (
                  <Swatch key={c} color={c} on={penColor === c} onClick={() => setPenColor(c)} />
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
          <div className="pointer-events-auto flex items-center gap-0.5 rounded-[14px] bg-bg/95 p-1 ring-1 ring-rule backdrop-blur">
            {TOOLS.map((t) => (
              <ToolButton key={t.id} label={`${t.label} (${t.key})`} on={tool === t.id} onClick={() => setTool(t.id)}>
                {t.icon}
              </ToolButton>
            ))}
            <ToolButton label="Add a picture" on={false} onClick={() => fileInput.current?.click()}>
              <ImageIcon size={17} />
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
      <div data-ui className="absolute bottom-[max(16px,env(safe-area-inset-bottom))] left-3 flex items-center gap-0.5 rounded-[12px] bg-bg/95 p-1 ring-1 ring-rule backdrop-blur max-sm:bottom-[84px]">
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

/** A text box that grows with what's typed. Enter makes a new line; Escape or clicking away finishes. */
function AutoTextarea({ value, onChange, onDone }: { value: string; onChange: (v: string) => void; onDone: () => void }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.style.height = "0px";
    el.style.height = `${el.scrollHeight}px`;
  }, [value]);
  useEffect(() => {
    const el = ref.current!;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  return (
    <textarea
      ref={ref}
      value={value}
      rows={1}
      placeholder="Write something…"
      onChange={(e) => onChange(e.target.value)}
      onBlur={onDone}
      onKeyDown={(e) => {
        if (e.key === "Escape" || (e.key === "Enter" && (e.metaKey || e.ctrlKey))) {
          e.preventDefault();
          ref.current?.blur();
        }
      }}
      className="block w-full resize-none overflow-hidden bg-transparent p-0 text-inherit outline-none placeholder:text-ghost [font:inherit] [letter-spacing:inherit] [line-height:inherit]"
    />
  );
}

function ToolButton({ label, on, onClick, children, disabled, small }: { label: string; on: boolean; onClick: () => void; children: ReactNode; disabled?: boolean; small?: boolean }) {
  return (
    <Tip label={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={on}
        disabled={disabled}
        onClick={onClick}
        className={cn(
          "relative inline-flex items-center justify-center rounded-[10px] transition-colors disabled:opacity-35",
          small ? "size-7 rounded-[8px]" : "size-9",
          on ? "text-ink" : "text-muted hover:bg-hover hover:text-ink",
        )}
      >
        {on && <motion.span layoutId="jot-tool" className="absolute inset-0 rounded-[10px] bg-selected" transition={{ type: "spring", stiffness: 520, damping: 38 }} />}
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
      className="pointer-events-auto flex items-center gap-0.5 rounded-full bg-bg/95 p-1 ring-1 ring-rule backdrop-blur"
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


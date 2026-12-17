/*
  A jotter note's canvas, as saved. Positions are in canvas units: at 100%
  zoom one unit is one pixel. Ink keeps its points as a flat [x, y, x, y, …]
  list, rounded, so long drawings stay small.
*/

export type InkColor = "ink" | "accent" | "blue" | "green" | "purple" | "red" | "yellow";
export type TextSize = "s" | "m" | "l" | "xl";

/**
 * What the AI found in a text: the suggestions for its current words (`h` is
 * a hash of the text they were made for; any edit makes them stale until it's
 * read again) and the quotes you dismissed, so they aren't suggested again.
 */
export type TextAi = { h: string; s: Suggestion[]; x?: string[] };
export type Suggestion = {
  quote: string;
  start: number;
  end: number;
  title: string;
  projectId?: string;
  startDate?: string;
  due?: string;
  priority: number;
  owner: { kind: "person" | "agent" | "none"; id?: string; name?: string; avatarVersion?: string };
  why?: string;
};
export type TextItem = { id: string; type: "text"; x: number; y: number; w: number; text: string; size: TextSize; color: InkColor; ai?: TextAi };
export type InkItem = { id: string; type: "ink"; points: number[]; color: InkColor; size: number; highlight?: boolean };
export type ImageItem = { id: string; type: "image"; x: number; y: number; w: number; h: number; image: string };
export type PersonItem = { id: string; type: "person"; x: number; y: number; userId: string; name: string };
/** A live card for a task, showing its status, owner and dates as they change. */
export type TaskCardItem = { id: string; type: "task"; x: number; y: number; w: number; taskKey: string };
export type Item = TextItem | InkItem | ImageItem | PersonItem | TaskCardItem;

export type View = { x: number; y: number; zoom: number };
export type Content = { items: Item[]; view?: View };

export const COLORS: Record<InkColor, string> = {
  ink: "var(--ink)",
  accent: "var(--accent)",
  blue: "#3B82F6",
  green: "#16A34A",
  purple: "#8B5CF6",
  red: "#E5484D",
  yellow: "#F5C518",
};
export const COLOR_NAMES: Record<InkColor, string> = { ink: "Ink", accent: "Orange", blue: "Blue", green: "Green", purple: "Purple", red: "Red", yellow: "Yellow" };

export const TEXT_PX: Record<TextSize, number> = { s: 13, m: 16, l: 22, xl: 34 };
export const TEXT_LABEL: Record<TextSize, string> = { s: "Small", m: "Medium", l: "Large", xl: "Title" };

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 6;

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Reads saved content defensively: anything malformed is dropped, not crashed on. */
export function parseContent(raw: unknown): Content {
  const c = (raw && typeof raw === "object" ? raw : {}) as { items?: unknown; view?: unknown };
  const items = Array.isArray(c.items)
    ? (c.items
        .filter((i) => i && typeof i === "object" && typeof (i as Item).id === "string")
        // A text block always has text (an empty one reads as "").
        .map((i) => ((i as Item).type === "text" && typeof (i as TextItem).text !== "string" ? { ...(i as TextItem), text: "" } : i)) as Item[])
    : [];
  const v = c.view as View | undefined;
  const view = v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.zoom) ? v : undefined;
  return { items, view };
}

/** The box an item covers, in canvas units. Text height is measured from the page when it can be. */
export function bounds(i: Item, textHeight?: (id: string) => number | undefined): { x: number; y: number; w: number; h: number } {
  switch (i.type) {
    case "ink": {
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let k = 0; k < i.points.length; k += 2) {
        minX = Math.min(minX, i.points[k]!);
        maxX = Math.max(maxX, i.points[k]!);
        minY = Math.min(minY, i.points[k + 1]!);
        maxY = Math.max(maxY, i.points[k + 1]!);
      }
      const pad = i.size / 2;
      return { x: minX - pad, y: minY - pad, w: maxX - minX + i.size, h: maxY - minY + i.size };
    }
    case "text":
      return { x: i.x, y: i.y, w: i.w, h: textHeight?.(i.id) ?? TEXT_PX[i.size] * 1.5 };
    case "image":
      return { x: i.x, y: i.y, w: i.w, h: i.h };
    case "person":
      return { x: i.x, y: i.y, w: 24 + i.name.length * 7.5 + 20, h: 30 };
    case "task":
      return { x: i.x, y: i.y, w: i.w, h: textHeight?.(i.id) ?? 96 };
  }
}

/** Whether a canvas point is within `r` of an ink stroke. */
export function nearInk(i: InkItem, x: number, y: number, r: number): boolean {
  const p = i.points;
  const reach = r + i.size / 2;
  if (p.length === 2) return Math.hypot(p[0]! - x, p[1]! - y) <= reach;
  for (let k = 0; k + 3 < p.length; k += 2) {
    const ax = p[k]!, ay = p[k + 1]!, bx = p[k + 2]!, by = p[k + 3]!;
    const dx = bx - ax, dy = by - ay;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
    if (Math.hypot(ax + t * dx - x, ay + t * dy - y) <= reach) return true;
  }
  return false;
}

/** A short, stable hash of a text, to tell whether suggestions still fit it. */
export function textHash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36) + s.length.toString(36);
}

/** Task references in a text: "#SQ-12". */
export const TASK_REF = /#SQ-(\d{1,9})\b/gi;

/** Every task key a note mentions or shows as a card. */
export function taskKeys(items: Item[]): string[] {
  const keys = new Set<string>();
  for (const i of items) {
    if (i.type === "task") keys.add(i.taskKey.toUpperCase());
    if (i.type === "text") for (const m of i.text.matchAll(TASK_REF)) keys.add(`SQ-${m[1]}`);
  }
  return [...keys].sort();
}

/** About how tall a text block is: its lines, wrapped at its width, in its font size. */
export function textHeight(t: TextItem): number {
  const px = TEXT_PX[t.size] ?? 16;
  const perLine = Math.max(8, Math.floor((t.w - 12) / (px * 0.52)));
  const lines = (t.text ?? "").split("\n").reduce((n, para) => n + Math.max(1, Math.ceil(para.length / perLine)), 0);
  return lines * px * (t.size === "xl" ? 1.2 : 1.45) + 4;
}

const est = (items: Item[]) => (id: string) => {
  const t = items.find((i) => i.id === id);
  return t?.type === "text" ? textHeight(t) : undefined;
};

/**
 * Where a block added from outside the page (the quick jot) should go: right
 * under what you were last working on, not under the far corner of the page.
 * That's the lowest thing you could see when you last looked at the note
 * (its saved view), or, without a view, the last thing written. It lines up
 * with that block's left edge and width, then steps down past anything in
 * the way.
 */
export function placeNext(items: Item[], view?: View): { x: number; y: number; w: number } {
  if (!items.length) return { x: 0, y: 0, w: 420 };
  const h = est(items);
  const boxes = items.map((i) => ({ i, b: bounds(i, h) }));
  let anchor: (typeof boxes)[number] | undefined;
  if (view && view.zoom > 0) {
    // What was on screen last time (a typical window's worth).
    const vx = -view.x / view.zoom;
    const vy = -view.y / view.zoom;
    const vw = 1280 / view.zoom;
    const vh = 800 / view.zoom;
    const seen = boxes.filter(({ b }) => b.x < vx + vw && b.x + b.w > vx && b.y < vy + vh && b.y + b.h > vy);
    anchor = seen.sort((a, z) => a.b.y + a.b.h - (z.b.y + z.b.h)).at(-1);
  }
  // Otherwise the most recent writing (items are kept in the order they were made).
  anchor ??= [...boxes].reverse().find(({ i }) => i.type === "text") ?? boxes.at(-1)!;
  const w = anchor.i.type === "text" ? Math.max(280, anchor.i.w) : 420;
  const x = Math.round(anchor.b.x);
  let y = Math.round(anchor.b.y + anchor.b.h + 28);
  // Step down past anything sitting in that spot.
  for (let n = 0; n < 50; n++) {
    const hit = boxes.find(({ b }) => b.x < x + w && b.x + b.w > x && b.y < y + 48 && b.y + b.h > y);
    if (!hit) break;
    y = Math.round(hit.b.y + hit.b.h + 28);
  }
  return { x, y, w };
}

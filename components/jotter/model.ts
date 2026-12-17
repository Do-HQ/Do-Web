/*
  A jotter note's canvas, as saved. Positions are in canvas units: at 100%
  zoom one unit is one pixel. Ink keeps its points as a flat [x, y, x, y, …]
  list, rounded, so long drawings stay small.
*/

export type InkColor = "ink" | "accent" | "blue" | "green" | "purple" | "red";
export type TextSize = "s" | "m" | "l" | "xl";

export type TextItem = { id: string; type: "text"; x: number; y: number; w: number; text: string; size: TextSize; color: InkColor };
export type InkItem = { id: string; type: "ink"; points: number[]; color: InkColor; size: number; highlight?: boolean };
export type ImageItem = { id: string; type: "image"; x: number; y: number; w: number; h: number; image: string };
export type PersonItem = { id: string; type: "person"; x: number; y: number; userId: string; name: string };
export type Item = TextItem | InkItem | ImageItem | PersonItem;

export type View = { x: number; y: number; zoom: number };
export type Content = { items: Item[]; view?: View };

export const COLORS: Record<InkColor, string> = {
  ink: "var(--ink)",
  accent: "var(--accent)",
  blue: "#3B82F6",
  green: "#16A34A",
  purple: "#8B5CF6",
  red: "#E5484D",
};
export const COLOR_NAMES: Record<InkColor, string> = { ink: "Ink", accent: "Orange", blue: "Blue", green: "Green", purple: "Purple", red: "Red" };

export const TEXT_PX: Record<TextSize, number> = { s: 13, m: 16, l: 22, xl: 34 };
export const TEXT_LABEL: Record<TextSize, string> = { s: "Small", m: "Medium", l: "Large", xl: "Title" };

export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 6;

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** Reads saved content defensively: anything malformed is dropped, not crashed on. */
export function parseContent(raw: unknown): Content {
  const c = (raw && typeof raw === "object" ? raw : {}) as { items?: unknown; view?: unknown };
  const items = Array.isArray(c.items) ? (c.items.filter((i) => i && typeof i === "object" && typeof (i as Item).id === "string") as Item[]) : [];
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

"use client";

import type { PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { create } from "zustand";
import { animate, motion, motionValue } from "motion/react";
import { dayKey, isTimed, TASK_MINUTES, type CalItem } from "@/lib/calendar-data";
import { spring } from "@/lib/motion";
import { ChipBody, chipStyle } from "./item-chip";

/*
  Pointer-driven drag for calendar items. The item itself stays put (dimmed)
  while a floating copy follows the pointer; drop targets are any element
  with `data-drop-day="yyyy-MM-dd"`. Time columns also carry
  `data-drop-start / data-drop-end / data-drop-hour` so the drop snaps to a
  15 minute slot. On drop the copy springs into the item's new place.
*/

export type DropTarget = { day: string; minutes?: number };
export type DropFn = (item: CalItem, target: DropTarget) => void;

type DragState = {
  item: CalItem | null;
  over: DropTarget | null;
  phase: "idle" | "drag" | "drop" | "cancel";
  landed: string | null;
};

export const useDrag = create<DragState>(() => ({ item: null, over: null, phase: "idle", landed: null }));

const gx = motionValue(0);
const gy = motionValue(0);
const gw = motionValue(160);
const gh = motionValue(24);

type Session = {
  item: CalItem;
  onDrop: DropFn;
  startX: number;
  startY: number;
  grabX: number;
  grabY: number;
  origin: DOMRect;
  started: boolean;
};
let session: Session | null = null;
let justEnded = false;

/** True right after a drag ends, so the click that follows the pointerup is ignored. */
export const dragJustEnded = () => justEnded;

/** Stable identity for "the chip that just landed", across recurring ids. */
export const landKey = (i: CalItem) => `${i.kind === "event" ? i.event.id : i.id}|${dayKey(i.date)}`;

const snap = (m: number, to = 15) => Math.round(m / to) * to;

function hitTest(x: number, y: number): DropTarget | null {
  if (!session) return null;
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-drop-day]");
  if (!el) return null;
  const day = el.dataset.dropDay!;
  const it = session.item;
  if (el.dataset.dropStart) {
    const start = Number(el.dataset.dropStart);
    const end = Number(el.dataset.dropEnd);
    const hourH = Number(el.dataset.dropHour);
    const r = el.getBoundingClientRect();
    const top = y - session.grabY;
    const dur = isTimed(it) ? it.endMin - it.startMin : TASK_MINUTES;
    const m = snap(start + ((top - r.top) / hourH) * 60);
    return { day, minutes: Math.max(start, Math.min(end - Math.min(dur, 60), m)) };
  }
  return { day };
}

function cleanup() {
  window.removeEventListener("pointermove", onMove);
  window.removeEventListener("pointerup", onUp);
  window.removeEventListener("pointercancel", onCancel);
  window.removeEventListener("keydown", onKey);
  document.body.style.removeProperty("cursor");
  document.body.style.removeProperty("user-select");
}

function onMove(e: PointerEvent) {
  const s = session;
  if (!s) return;
  if (!s.started) {
    if (Math.hypot(e.clientX - s.startX, e.clientY - s.startY) < 4) return;
    s.started = true;
    gw.set(Math.max(140, Math.min(260, s.origin.width)));
    gh.set(Math.max(22, Math.min(30, s.origin.height)));
    s.grabX = Math.min(s.grabX, gw.get() - 12);
    s.grabY = Math.min(s.grabY, gh.get() - 4);
    useDrag.setState({ item: s.item, phase: "drag", over: null, landed: null });
    document.body.style.cursor = "grabbing";
    document.body.style.userSelect = "none";
  }
  gx.set(e.clientX - s.grabX);
  gy.set(e.clientY - s.grabY);
  const over = hitTest(e.clientX, e.clientY);
  const prev = useDrag.getState().over;
  if (over?.day !== prev?.day || over?.minutes !== prev?.minutes) useDrag.setState({ over });
}

function finish() {
  useDrag.setState({ item: null, over: null, phase: "idle" });
  setTimeout(() => useDrag.setState({ landed: null }), 50);
}

function cancelBack(s: Session) {
  useDrag.setState({ phase: "cancel", over: null });
  Promise.all([animate(gx, s.origin.left, spring), animate(gy, s.origin.top, spring)]).then(finish);
}

function onUp() {
  const s = session;
  session = null;
  cleanup();
  if (!s || !s.started) return;
  justEnded = true;
  setTimeout(() => (justEnded = false), 0);

  const { over } = useDrag.getState();
  const it = s.item;
  // A task can also move between the hours and the whole-day row on the same day.
  const was = isTimed(it) ? it.startMin : undefined;
  const moved =
    over &&
    (over.day !== dayKey(it.date) ||
      (it.kind === "task" ? over.minutes !== was : over.minutes !== undefined && over.minutes !== was));
  if (!over || !moved) return cancelBack(s);

  s.onDrop(it, over);
  const key = `${it.kind === "event" ? it.event.id : it.id}|${over.day}`;
  useDrag.setState({ phase: "drop", landed: key, over: null });
  // Wait a frame for the item to render in its new place, then fly the copy there.
  requestAnimationFrame(() => {
    const target = document.querySelector(`[data-chip="${CSS.escape(key)}"]`)?.getBoundingClientRect();
    if (!target) return finish();
    Promise.all([
      animate(gx, target.left, spring),
      animate(gy, target.top, spring),
      animate(gw, target.width, spring),
      animate(gh, target.height, spring),
    ]).then(finish);
  });
}

function onCancel() {
  const s = session;
  session = null;
  cleanup();
  if (s?.started) cancelBack(s);
}

function onKey(e: KeyboardEvent) {
  if (e.key === "Escape") onCancel();
}

/** Pointer handlers that make an element a drag source (mouse and pen; touch keeps scrolling). */
export function dragSource(item: CalItem, onDrop?: DropFn) {
  // Your own Google or Outlook events are moved there, not here.
  if (!onDrop || (item.kind === "event" && item.event.external)) return {};
  return {
    onPointerDown: (e: ReactPointerEvent<HTMLElement>) => {
      if (e.button !== 0 || e.pointerType === "touch" || session) return;
      e.stopPropagation();
      const origin = e.currentTarget.getBoundingClientRect();
      session = { item, onDrop, startX: e.clientX, startY: e.clientY, grabX: e.clientX - origin.left, grabY: e.clientY - origin.top, origin, started: false };
      gx.set(origin.left);
      gy.set(origin.top);
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onCancel);
      window.addEventListener("keydown", onKey);
    },
  };
}

/** The floating copy. Render once per screen that has drag sources. */
export function DragLayer() {
  const item = useDrag((s) => s.item);
  const phase = useDrag((s) => s.phase);
  if (!item) return null;
  return createPortal(
    <motion.div
      aria-hidden
      style={{ x: gx, y: gy, width: gw, height: gh, ...chipStyle(item) }}
      initial={{ scale: 1, rotate: 0 }}
      animate={phase === "drag" ? { scale: 1.04, rotate: -1.5 } : { scale: 1, rotate: 0 }}
      transition={spring}
      className="pointer-events-none fixed left-0 top-0 z-[80] flex items-center gap-1.5 overflow-hidden rounded-[6px] bg-float px-1.5 text-[12px] ring-1 ring-accent/40"
    >
      <ChipBody item={item} />
    </motion.div>,
    document.body,
  );
}

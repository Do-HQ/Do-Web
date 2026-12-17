"use client";

import { create } from "zustand";

/*
  The quick jot: a sticky note over any page, for writing something down
  without leaving what you're doing. It writes one text block in a jotter
  note (a new one, or one of yours), and stays where you left it, open or
  folded into a tab, across pages and reloads.
*/

const KEY = "squircle.quickJot";

export type QuickJotState = {
  open: boolean;
  collapsed: boolean;
  /** The note it writes into; null until the first word (new notes are made lazily). */
  noteId: string | null;
  /** The text block it writes, in that note. */
  itemId: string;
  /** Whether the note was made by this quick jot (its title can come from the first line). */
  fresh: boolean;
  /** Changes each time a new jot starts, so the editor starts clean. */
  session: number;
  x: number;
  y: number;
  w: number;
  h: number;
};

type Actions = {
  hydrate: () => void;
  /** A new jot: a blank sticky that becomes a new note once you write. */
  start: (into?: string | null) => void;
  /** Write into another note instead (only before the first word is saved). */
  target: (noteId: string | null) => void;
  bound: (noteId: string) => void;
  collapse: () => void;
  expand: () => void;
  close: () => void;
  place: (r: Partial<Pick<QuickJotState, "x" | "y" | "w" | "h">>) => void;
};

const newItem = () => `qj${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;

const initial: QuickJotState = { open: false, collapsed: false, noteId: null, itemId: newItem(), fresh: true, session: 0, x: -1, y: -1, w: 380, h: 300 };

function save(s: QuickJotState) {
  try {
    const { open, collapsed, noteId, itemId, fresh, x, y, w, h } = s;
    localStorage.setItem(KEY, JSON.stringify({ open, collapsed, noteId, itemId, fresh, x, y, w, h }));
  } catch {}
}

export const useQuickJot = create<QuickJotState & Actions>((set, get) => {
  const put = (p: Partial<QuickJotState>) => {
    set(p);
    save(get());
  };
  return {
    ...initial,
    hydrate: () => {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) set({ ...JSON.parse(raw), session: 1 });
      } catch {}
    },
    start: (into = null) => put({ open: true, collapsed: false, noteId: into, itemId: newItem(), fresh: !into, session: get().session + 1 }),
    target: (noteId) => put({ noteId, fresh: !noteId }),
    bound: (noteId) => put({ noteId }),
    collapse: () => put({ collapsed: true }),
    expand: () => put({ collapsed: false, open: true }),
    close: () => put({ open: false, collapsed: false, noteId: null, itemId: newItem(), fresh: true }),
    place: (r) => put(r),
  };
});

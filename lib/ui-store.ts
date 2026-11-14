"use client";

import { create } from "zustand";

const COLLAPSE_KEY = "squircle.sidebarCollapsed";

type UiState = {
  paletteOpen: boolean;
  navOpen: boolean;
  workspace: string;
  sidebarCollapsed: boolean;
  setPalette: (v: boolean) => void;
  setNav: (v: boolean) => void;
  setWorkspace: (name: string) => void;
  setSidebarCollapsed: (v: boolean) => void;
  /** Read the saved sidebar state after mount (kept out of SSR to avoid hydration drift). */
  hydrateSidebar: () => void;
};

/** App-wide UI state: command palette, mobile nav drawer, workspace, sidebar collapse. */
export const useUi = create<UiState>()((set) => ({
  paletteOpen: false,
  navOpen: false,
  workspace: "Squircle HQ",
  sidebarCollapsed: false,
  setPalette: (paletteOpen) => set({ paletteOpen }),
  setNav: (navOpen) => set({ navOpen }),
  setWorkspace: (workspace) => set({ workspace }),
  setSidebarCollapsed: (sidebarCollapsed) => {
    set({ sidebarCollapsed });
    try {
      localStorage.setItem(COLLAPSE_KEY, sidebarCollapsed ? "1" : "0");
    } catch {
      /* storage can be blocked; the toggle still works for this visit */
    }
  },
  hydrateSidebar: () => {
    try {
      set({ sidebarCollapsed: localStorage.getItem(COLLAPSE_KEY) === "1" });
    } catch {
      /* ignore */
    }
  },
}));

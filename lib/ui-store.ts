"use client";

import { create } from "zustand";

const COLLAPSE_KEY = "squircle.sidebarCollapsed";
const PROJECTS_OPEN_KEY = "squircle.sidebarProjectsOpen";
const FOCUS_CLOSED_KEY = "squircle.homeFocusClosed";

type UiState = {
  paletteOpen: boolean;
  navOpen: boolean;
  workspace: string;
  sidebarCollapsed: boolean;
  /** Whether the sidebar lists every project, or only the first few. */
  projectsOpen: boolean;
  /** Whether Home's "Your focus" is folded away. */
  focusClosed: boolean;
  setPalette: (v: boolean) => void;
  setNav: (v: boolean) => void;
  setWorkspace: (name: string) => void;
  setSidebarCollapsed: (v: boolean) => void;
  setProjectsOpen: (v: boolean) => void;
  setFocusClosed: (v: boolean) => void;
  /** Read the saved sidebar state after mount (kept out of SSR to avoid hydration drift). */
  hydrateSidebar: () => void;
};

/** App-wide UI state: command palette, mobile nav drawer, workspace, sidebar collapse. */
export const useUi = create<UiState>()((set) => ({
  paletteOpen: false,
  navOpen: false,
  workspace: "Squircle HQ",
  sidebarCollapsed: false,
  projectsOpen: false,
  focusClosed: false,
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
  setProjectsOpen: (projectsOpen) => {
    set({ projectsOpen });
    try {
      localStorage.setItem(PROJECTS_OPEN_KEY, projectsOpen ? "1" : "0");
    } catch {
      /* the toggle still works for this visit */
    }
  },
  setFocusClosed: (focusClosed) => {
    set({ focusClosed });
    try {
      localStorage.setItem(FOCUS_CLOSED_KEY, focusClosed ? "1" : "0");
    } catch {
      /* the toggle still works for this visit */
    }
  },
  hydrateSidebar: () => {
    try {
      set({
        sidebarCollapsed: localStorage.getItem(COLLAPSE_KEY) === "1",
        projectsOpen: localStorage.getItem(PROJECTS_OPEN_KEY) === "1",
        focusClosed: localStorage.getItem(FOCUS_CLOSED_KEY) === "1",
      });
    } catch {
      /* ignore */
    }
  },
}));

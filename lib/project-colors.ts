"use client";

import { useLayoutEffect, type CSSProperties } from "react";
import { useTheme } from "next-themes";
import { create } from "zustand";

/**
 * One source of truth for each project's color. Everything that represents a
 * project (sidebar dot, Home rows, calendar items, Needs you, the project's
 * own accent, chat, sheets, menus) reads from here, so changing it in
 * Customize updates every place at once.
 */
export const COLOR_OPTIONS = [
  { key: "orange", name: "Orange", hex: "#E8692A" },
  { key: "amber", name: "Amber", hex: "#D99A1E" },
  { key: "lime", name: "Lime", hex: "#6E9A1F" },
  { key: "green", name: "Green", hex: "#1F8A4C" },
  { key: "teal", name: "Teal", hex: "#14897E" },
  { key: "cyan", name: "Cyan", hex: "#1C8CB0" },
  { key: "blue", name: "Blue", hex: "#2F6FD6" },
  { key: "indigo", name: "Indigo", hex: "#4F56D1" },
  { key: "violet", name: "Violet", hex: "#7A4FD0" },
  { key: "pink", name: "Pink", hex: "#C2449A" },
  { key: "rose", name: "Rose", hex: "#D23F5B" },
  { key: "graphite", name: "Graphite", hex: "#4A4A4A" },
] as const;

type ColorState = {
  colors: Record<string, string>;
  setColor: (projectId: string, hex: string) => void;
};

export const useProjectColors = create<ColorState>()((set) => ({
  // Filled from the API as projects load (see useProjects).
  colors: {},
  setColor: (projectId, hex) => set((s) => ({ colors: { ...s.colors, [projectId]: hex } })),
}));

/** Live color for one project. */
export function useProjectColor(projectId: string | undefined): string {
  return useProjectColors((s) => (projectId ? s.colors[projectId] : undefined) ?? "#8C8C8C");
}

/** Non-hook read (for event handlers, data builders). */
export function projectColor(projectId: string | undefined): string {
  return (projectId && useProjectColors.getState().colors[projectId]) || "#8C8C8C";
}

/** The accent CSS variables for any hex, in light or dark mode. */
const accentCache = new Map<string, CSSProperties>();

export function accentFromHex(hex: string, dark = false): CSSProperties {
  const key = `${hex}|${dark}`;
  const hit = accentCache.get(key);
  if (hit) return hit;
  const out = buildAccent(hex, dark);
  accentCache.set(key, out);
  return out;
}

function buildAccent(hex: string, dark: boolean): CSSProperties {
  if (dark) {
    return {
      ["--accent" as string]: `color-mix(in oklab, ${hex} 80%, white)`,
      ["--accent-soft" as string]: `color-mix(in oklab, ${hex} 22%, #141414)`,
      ["--accent-soft-hover" as string]: `color-mix(in oklab, ${hex} 30%, #141414)`,
      ["--accent-ink" as string]: `color-mix(in oklab, ${hex} 65%, white)`,
    };
  }
  return {
    ["--accent" as string]: hex,
    ["--accent-soft" as string]: `color-mix(in oklab, ${hex} 13%, white)`,
    ["--accent-soft-hover" as string]: `color-mix(in oklab, ${hex} 20%, white)`,
    ["--accent-ink" as string]: `color-mix(in oklab, ${hex} 78%, black)`,
  };
}

/** Accent variables for a project, following the current light/dark theme. */
export function useProjectAccent(projectId: string | undefined): CSSProperties {
  const hex = useProjectColor(projectId);
  const { resolvedTheme } = useTheme();
  return accentFromHex(hex, resolvedTheme === "dark");
}

/**
 * While a project page is mounted, re-theme the whole document to the project's
 * color, so portaled surfaces (sheets, menus, popovers, modals) follow it too.
 */
export function useDocumentAccent(projectId: string | undefined) {
  const vars = useProjectAccent(projectId);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const entries = Object.entries(vars) as [string, string][];
    for (const [k, v] of entries) root.style.setProperty(k, v);
    return () => {
      for (const [k] of entries) root.style.removeProperty(k);
    };
  }, [vars]);
}

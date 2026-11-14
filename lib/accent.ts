import type { CSSProperties } from "react";

export type AccentKey = "orange" | "blue" | "green" | "violet" | "graphite";

export const ACCENTS: Record<AccentKey, { accent: string; soft: string; softHover: string; ink: string }> = {
  orange: { accent: "#E8692A", soft: "#FCEBDF", softHover: "#F9DCC8", ink: "#A4470D" },
  blue: { accent: "#2F6FD6", soft: "#E3EDFB", softHover: "#D2E2F8", ink: "#1F56B0" },
  green: { accent: "#1F8A4C", soft: "#E1F2E8", softHover: "#CDE9D8", ink: "#17663A" },
  violet: { accent: "#7A4FD0", soft: "#EEE7FA", softHover: "#E2D7F6", ink: "#5F37B0" },
  graphite: { accent: "#3D3D3D", soft: "#ECECEC", softHover: "#E1E1E1", ink: "#2A2A2A" },
};

/** CSS variables that re-theme everything inside a page to one accent, in light or dark. */
export function accentVars(key: AccentKey, dark = false): CSSProperties {
  const a = ACCENTS[key];
  if (dark) {
    const base = key === "graphite" ? "#BDBDBD" : a.accent;
    return {
      ["--accent" as string]: base,
      ["--accent-soft" as string]: `color-mix(in oklab, ${base} 20%, #141414)`,
      ["--accent-soft-hover" as string]: `color-mix(in oklab, ${base} 28%, #141414)`,
      ["--accent-ink" as string]: `color-mix(in oklab, ${base} 70%, white)`,
    };
  }
  return {
    ["--accent" as string]: a.accent,
    ["--accent-soft" as string]: a.soft,
    ["--accent-soft-hover" as string]: a.softHover,
    ["--accent-ink" as string]: a.ink,
  };
}

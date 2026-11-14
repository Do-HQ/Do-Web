"use client";

import type { CSSProperties, ReactNode } from "react";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import {
  BookOpen01Icon,
  Briefcase01Icon,
  Calendar03Icon,
  ChartLineData01Icon,
  CodeIcon,
  Coffee01Icon,
  Compass01Icon,
  FavouriteIcon,
  FlashIcon,
  Globe02Icon,
  Idea01Icon,
  Leaf01Icon,
  Mail01Icon,
  Megaphone01Icon,
  MusicNote01Icon,
  PaintBoardIcon,
  PenTool01Icon,
  Rocket01Icon,
  Search01Icon,
  Shield01Icon,
  StarIcon,
  Target01Icon,
} from "@hugeicons/core-free-icons";

/**
 * How an agent looks: a color from a small palette and an icon (a little
 * character or an object). The server stores only the names; drawing lives here.
 */

/** Each color has a shade for light mode and one for dark mode. */
export const AGENT_COLORS = {
  orange: ["#E8692A", "#F59A5C"],
  red: ["#D93B3B", "#F27474"],
  pink: ["#D6407F", "#F07AAE"],
  purple: ["#8B4FD8", "#B38AF0"],
  indigo: ["#5457D6", "#8E91F2"],
  blue: ["#2F7FD8", "#6FAEF0"],
  teal: ["#148F8A", "#4FC6C0"],
  green: ["#2E9447", "#5FC77A"],
  lime: ["#6E9A12", "#A3CC4A"],
  amber: ["#C98A06", "#F0B93E"],
  brown: ["#9A6A43", "#C99A73"],
  gray: ["#6B7280", "#A1A8B3"],
} as const satisfies Record<string, readonly [string, string]>;
export type AgentColor = keyof typeof AGENT_COLORS;
export const AGENT_COLOR_NAMES = Object.keys(AGENT_COLORS) as AgentColor[];

/** An agent with no color picked still gets a steady one of its own. */
export function agentColor(color: string | undefined, seed: string): AgentColor {
  if (color && color in AGENT_COLORS) return color as AgentColor;
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return AGENT_COLOR_NAMES[Math.abs(h) % AGENT_COLOR_NAMES.length]!;
}

/** CSS variables for a color; pair with `agentInk` / `agentTint` classes. */
export function agentColorVars(color: AgentColor): CSSProperties {
  const [light, dark] = AGENT_COLORS[color];
  return { "--agent": light, "--agent-dark": dark } as CSSProperties;
}
export const agentInk = "text-[var(--agent)] dark:text-[var(--agent-dark)]";
export const agentTint = "bg-[color-mix(in_oklab,var(--agent)_15%,transparent)] dark:bg-[color-mix(in_oklab,var(--agent-dark)_18%,transparent)]";

// ---------- Icons ----------

const stroke = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const dot = (cx: number, cy: number) => <circle cx={cx} cy={cy} r={1.05} fill="currentColor" />;

/** Little characters, drawn in the same line weight as the icon pack. */
const FACES: Record<string, ReactNode> = {
  smile: (
    <>
      <circle cx="12" cy="12.5" r="8" {...stroke} />
      {dot(9.3, 11.3)}
      {dot(14.7, 11.3)}
      <path d="M9 14.8c1.7 1.6 4.3 1.6 6 0" {...stroke} />
    </>
  ),
  glasses: (
    <>
      <circle cx="12" cy="12.5" r="8" {...stroke} />
      <circle cx="9.2" cy="11.5" r="1.9" {...stroke} />
      <circle cx="14.8" cy="11.5" r="1.9" {...stroke} />
      <path d="M11.1 11.5h1.8M10 16h4" {...stroke} />
    </>
  ),
  beanie: (
    <>
      <path d="M5 13.5a7 7 0 0 0 14 0" {...stroke} />
      <path d="M5 13.5V12a7 7 0 0 1 14 0v1.5z" {...stroke} />
      <circle cx="12" cy="3.6" r="1.3" {...stroke} />
      {dot(9.4, 15.6)}
      {dot(14.6, 15.6)}
    </>
  ),
  headphones: (
    <>
      <circle cx="12" cy="13" r="6.5" {...stroke} />
      <path d="M4.5 13a7.5 7.5 0 0 1 15 0" {...stroke} />
      <rect x="3" y="12" width="2.6" height="4.6" rx="1.3" {...stroke} />
      <rect x="18.4" y="12" width="2.6" height="4.6" rx="1.3" {...stroke} />
      {dot(9.8, 12.6)}
      {dot(14.2, 12.6)}
      <path d="M10.2 15.6c1 .8 2.6.8 3.6 0" {...stroke} />
    </>
  ),
  robot: (
    <>
      <rect x="4.5" y="7.5" width="15" height="12.5" rx="4.5" {...stroke} />
      <path d="M12 7.5V4.8" {...stroke} />
      <circle cx="12" cy="3.6" r="1.1" fill="currentColor" />
      <circle cx="9.3" cy="13" r="1.3" fill="currentColor" />
      <circle cx="14.7" cy="13" r="1.3" fill="currentColor" />
      <path d="M10 16.6h4" {...stroke} />
    </>
  ),
  bun: (
    <>
      <circle cx="12" cy="13.5" r="7" {...stroke} />
      <circle cx="12" cy="4.4" r="2" {...stroke} />
      {dot(9.6, 12.6)}
      {dot(14.4, 12.6)}
      <path d="M9.6 15.8c1.4 1.2 3.4 1.2 4.8 0" {...stroke} />
    </>
  ),
  wink: (
    <>
      <circle cx="12" cy="12.5" r="8" {...stroke} />
      <path d="M8.3 11.4h2" {...stroke} />
      {dot(14.7, 11.3)}
      <path d="M9 14.6c1.7 1.8 4.3 1.8 6 0" {...stroke} />
    </>
  ),
  cat: (
    <>
      <path d="M5.5 11V4.8l4 3.1a7 7 0 0 1 5 0l4-3.1V11" {...stroke} />
      <circle cx="12" cy="13.6" r="6.8" {...stroke} />
      {dot(9.5, 12.8)}
      {dot(14.5, 12.8)}
      <path d="M11.2 15.3h1.6l-.8.8z" {...stroke} />
    </>
  ),
};

const OBJECTS: Record<string, IconSvgElement> = {
  pen: PenTool01Icon,
  megaphone: Megaphone01Icon,
  chart: ChartLineData01Icon,
  rocket: Rocket01Icon,
  idea: Idea01Icon,
  leaf: Leaf01Icon,
  heart: FavouriteIcon,
  star: StarIcon,
  bolt: FlashIcon,
  coffee: Coffee01Icon,
  compass: Compass01Icon,
  palette: PaintBoardIcon,
  briefcase: Briefcase01Icon,
  search: Search01Icon,
  mail: Mail01Icon,
  calendar: Calendar03Icon,
  book: BookOpen01Icon,
  target: Target01Icon,
  globe: Globe02Icon,
  music: MusicNote01Icon,
  code: CodeIcon,
  shield: Shield01Icon,
};

export const FACE_ICONS = Object.keys(FACES);
export const OBJECT_ICONS = Object.keys(OBJECTS);

/** The Squircle agent glyph: the default icon. */
function Glyph({ size }: { size: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0">
      <path d="M12 3.5c5.9 0 8.5 2.6 8.5 8.5s-2.6 8.5-8.5 8.5-8.5-2.6-8.5-8.5 2.6-8.5 8.5-8.5z" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
    </svg>
  );
}

/** Draws an agent icon by name; unknown or empty names draw the glyph. */
export function AgentIcon({ icon, size }: { icon?: string; size: number }) {
  if (icon && FACES[icon]) {
    return (
      <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
        {FACES[icon]}
      </svg>
    );
  }
  if (icon && OBJECTS[icon]) return <HugeiconsIcon icon={OBJECTS[icon]} size={size} strokeWidth={1.6} className="shrink-0" aria-hidden />;
  return <Glyph size={size} />;
}

/** Plain-words label for an icon picker button. */
export const iconLabel = (icon: string) => (icon ? `${icon.charAt(0).toUpperCase()}${icon.slice(1)}` : "Squircle");

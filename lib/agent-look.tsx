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
  Pizza01Icon,
  Plant01Icon,
  Camera01Icon,
  Mic01Icon,
  Video01Icon,
  GraduationScrollIcon,
  Medal01Icon,
  Award01Icon,
  GiftIcon,
  Moon02Icon,
  Sun03Icon,
  CloudIcon,
  UmbrellaIcon,
  Airplane01Icon,
  Car01Icon,
  Bicycle01Icon,
  Home01Icon,
  Store01Icon,
  ShoppingCart01Icon,
  MoneyBag01Icon,
  Wallet01Icon,
  Calculator01Icon,
  Database01Icon,
  Bug01Icon,
  AiBrain01Icon,
  PuzzleIcon,
  Diamond01Icon,
  CrownIcon,
  Flag01Icon,
  FireIcon,
  Ticket01Icon,
  HeadphonesIcon,
  GameController01Icon,
  PaintBrush01Icon,
  Tag01Icon,
  PackageIcon,
  TruckDeliveryIcon,
  Scissor01Icon,
  Atom01Icon,
  TestTube01Icon,
  Dumbbell01Icon,
  ChefHatIcon,
  CakeIcon,
  Hamburger01Icon,
  Flower01Icon,
  Tree01Icon,
  MountainIcon,
  WaveIcon,
  Message01Icon,
  Presentation01Icon,
  Analytics01Icon,
  PieChartIcon,
  Wrench01Icon,
  Hammer01Icon,
  Key01Icon,
  Building01Icon,
  Hospital01Icon,
  LegalHammerIcon,
  Cards01Icon,
  Telescope01Icon,
  MagicWand01Icon,
  Note01Icon,
  Task01Icon,
  Robot01Icon,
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
  cool: (
    <>
      <circle cx="12" cy="12.5" r="8" {...stroke} />
      <path d="M6.6 10.4h10.8M7.4 10.4c0 1.9.9 2.7 2.1 2.7s2-.8 2-2.7M12.5 10.4c0 1.9.9 2.7 2.1 2.7s2-.8 2-2.7" {...stroke} />
      <path d="M9.6 16c1.4.9 3.4.9 4.8 0" {...stroke} />
    </>
  ),
  happy: (
    <>
      <circle cx="12" cy="12.5" r="8" {...stroke} />
      <path d="M8.4 11.2c.5-.8 1.5-.8 2 0M13.6 11.2c.5-.8 1.5-.8 2 0" {...stroke} />
      <path d="M8.6 14.2h6.8c-.4 2-1.8 3-3.4 3s-3-1-3.4-3z" {...stroke} />
    </>
  ),
  surprised: (
    <>
      <circle cx="12" cy="12.5" r="8" {...stroke} />
      {dot(9.3, 11)}
      {dot(14.7, 11)}
      <circle cx="12" cy="15.4" r="1.4" {...stroke} />
    </>
  ),
  sleepy: (
    <>
      <circle cx="12" cy="12.5" r="8" {...stroke} />
      <path d="M8.3 11.6c.6.6 1.5.6 2.1 0M13.6 11.6c.6.6 1.5.6 2.1 0M10.4 15.6h3.2" {...stroke} />
    </>
  ),
  mustache: (
    <>
      <circle cx="12" cy="12.5" r="8" {...stroke} />
      {dot(9.4, 10.6)}
      {dot(14.6, 10.6)}
      <path d="M12 14.2c-1 1.3-2.8 1.6-3.9.7M12 14.2c1 1.3 2.8 1.6 3.9.7" {...stroke} />
    </>
  ),
  cap: (
    <>
      <path d="M5.2 12.2a6.8 6.8 0 0 0 13.6 0" {...stroke} />
      <path d="M5.2 12.2c0-3.8 3-6.4 6.8-6.4s6.8 2.6 6.8 6.4zM18.8 12.2h3" {...stroke} />
      {dot(9.6, 14.8)}
      {dot(14.4, 14.8)}
    </>
  ),
  crown: (
    <>
      <circle cx="12" cy="14" r="6.6" {...stroke} />
      <path d="M8 7.6 7.2 3.8l2.6 2 2.2-2.6 2.2 2.6 2.6-2-.8 3.8" {...stroke} />
      {dot(9.6, 13.4)}
      {dot(14.4, 13.4)}
      <path d="M10.2 16.4c1 .7 2.6.7 3.6 0" {...stroke} />
    </>
  ),
  bow: (
    <>
      <circle cx="12" cy="13.4" r="7.2" {...stroke} />
      <path d="M12 6.2 8.6 4.4v3.6zM12 6.2l3.4-1.8v3.6z" {...stroke} />
      {dot(9.5, 12.8)}
      {dot(14.5, 12.8)}
      <path d="M9.6 15.8c1.4 1.2 3.4 1.2 4.8 0" {...stroke} />
    </>
  ),
  ghost: (
    <>
      <path d="M5.6 20V11a6.4 6.4 0 0 1 12.8 0v9l-2.1-1.6-2.1 1.6-2.2-1.6-2.2 1.6-2.1-1.6z" {...stroke} />
      {dot(9.6, 11.2)}
      {dot(14.4, 11.2)}
    </>
  ),
  alien: (
    <>
      <path d="M12 20.5c-3.8 0-6.6-3.6-6.6-7.8S8.2 5.5 12 5.5s6.6 3 6.6 7.2-2.8 7.8-6.6 7.8z" {...stroke} />
      <path d="M8.6 6.6 7 3.4M15.4 6.6 17 3.4" {...stroke} />
      <path d="M8.2 12.4c.8-.9 2.2-.9 2.6.4-.9.6-2.2.4-2.6-.4zM15.8 12.4c-.8-.9-2.2-.9-2.6.4.9.6 2.2.4 2.6-.4z" {...stroke} />
    </>
  ),
  bear: (
    <>
      <circle cx="6.8" cy="7.2" r="2.2" {...stroke} />
      <circle cx="17.2" cy="7.2" r="2.2" {...stroke} />
      <circle cx="12" cy="13.2" r="7" {...stroke} />
      {dot(9.6, 12.2)}
      {dot(14.4, 12.2)}
      <ellipse cx="12" cy="15.6" rx="2.2" ry="1.6" {...stroke} />
    </>
  ),
  owl: (
    <>
      <path d="M5.5 9V18a2.5 2.5 0 0 0 2.5 2.5h8a2.5 2.5 0 0 0 2.5-2.5V9L16 4.5 12 7 8 4.5z" {...stroke} />
      <circle cx="9.3" cy="11.4" r="2" {...stroke} />
      <circle cx="14.7" cy="11.4" r="2" {...stroke} />
      <path d="M11.2 14.2 12 15.4l.8-1.2" {...stroke} />
    </>
  ),
  astronaut: (
    <>
      <circle cx="12" cy="12" r="8.5" {...stroke} />
      <rect x="6.8" y="8.4" width="10.4" height="7.4" rx="3.7" {...stroke} />
      <path d="M9.6 12.6c1.3.9 3.5.9 4.8 0" {...stroke} />
    </>
  ),
  sprout: (
    <>
      <circle cx="12" cy="14.4" r="6.4" {...stroke} />
      <path d="M12 8V5.6M12 5.6c0-1.6 1.2-2.6 3-2.6 0 1.6-1.2 2.6-3 2.6zM12 6.4c0-1.4-1.1-2.3-2.6-2.3 0 1.4 1.1 2.3 2.6 2.3z" {...stroke} />
      {dot(9.7, 13.8)}
      {dot(14.3, 13.8)}
      <path d="M10.2 16.6c1 .7 2.6.7 3.6 0" {...stroke} />
    </>
  ),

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
  "pizza": Pizza01Icon,
  "plant": Plant01Icon,
  "camera": Camera01Icon,
  "mic": Mic01Icon,
  "video": Video01Icon,
  "diploma": GraduationScrollIcon,
  "medal": Medal01Icon,
  "award": Award01Icon,
  "gift": GiftIcon,
  "moon": Moon02Icon,
  "sun": Sun03Icon,
  "cloud": CloudIcon,
  "umbrella": UmbrellaIcon,
  "plane": Airplane01Icon,
  "car": Car01Icon,
  "bike": Bicycle01Icon,
  "home": Home01Icon,
  "shop": Store01Icon,
  "cart": ShoppingCart01Icon,
  "money": MoneyBag01Icon,
  "wallet": Wallet01Icon,
  "calculator": Calculator01Icon,
  "database": Database01Icon,
  "bug": Bug01Icon,
  "brain": AiBrain01Icon,
  "puzzle": PuzzleIcon,
  "diamond": Diamond01Icon,
  "crown": CrownIcon,
  "flag": Flag01Icon,
  "fire": FireIcon,
  "ticket": Ticket01Icon,
  "headset": HeadphonesIcon,
  "game": GameController01Icon,
  "brush": PaintBrush01Icon,
  "tag": Tag01Icon,
  "package": PackageIcon,
  "truck": TruckDeliveryIcon,
  "scissors": Scissor01Icon,
  "atom": Atom01Icon,
  "lab": TestTube01Icon,
  "fitness": Dumbbell01Icon,
  "chef": ChefHatIcon,
  "cake": CakeIcon,
  "burger": Hamburger01Icon,
  "flower": Flower01Icon,
  "tree": Tree01Icon,
  "mountain": MountainIcon,
  "wave": WaveIcon,
  "chat": Message01Icon,
  "slides": Presentation01Icon,
  "analytics": Analytics01Icon,
  "pie": PieChartIcon,
  "wrench": Wrench01Icon,
  "hammer": Hammer01Icon,
  "key": Key01Icon,
  "office": Building01Icon,
  "health": Hospital01Icon,
  "legal": LegalHammerIcon,
  "cards": Cards01Icon,
  "telescope": Telescope01Icon,
  "wand": MagicWand01Icon,
  "note": Note01Icon,
  "tasks": Task01Icon,
  "robot-icon": Robot01Icon,
};

/**
 * How the animated icons move. Shipped with the icons (React hoists one copy
 * into <head>), so they work wherever an icon shows up.
 */
const ANIMATION_CSS = `.ag-bob { animation: ag-bob 2.4s ease-in-out infinite; }
.ag-float { animation: ag-float 3s ease-in-out infinite; }
.ag-hop { animation: ag-bob 1s ease-in-out infinite; }
.ag-blink { transform-box: fill-box; transform-origin: center; animation: ag-blink 4s infinite; }
.ag-wave { transform-box: fill-box; transform-origin: 15% 90%; animation: ag-wave 1.8s ease-in-out infinite; }
.ag-beat, .ag-twinkle { transform-box: fill-box; transform-origin: center; }
.ag-beat { animation: ag-beat 1.2s ease-in-out infinite; }
.ag-twinkle { animation: ag-twinkle 2.6s ease-in-out infinite; }
.ag-shake { animation: ag-shake .45s linear infinite; }
.ag-flicker { transform-box: fill-box; transform-origin: top; animation: ag-flicker .3s ease-in-out infinite alternate; }
.ag-draw { stroke-dasharray: 20; animation: ag-draw 2.2s ease-in-out infinite; }
.ag-write { animation: ag-write 2.2s ease-in-out infinite; }
.ag-z { animation: ag-z 2.4s ease-out infinite; }
.ag-dot { animation: ag-dots 1.4s ease-in-out infinite; }
.ag-d2 { animation-delay: .2s; }
.ag-d3 { animation-delay: .4s; }
.ag-flash { animation: ag-flash 1.6s ease-in-out infinite; }
.ag-twitch { transform-box: fill-box; transform-origin: 50% 100%; animation: ag-twitch 3.2s infinite; }
.ag-orbit { transform-origin: 12px 12px; animation: ag-orbit 2.6s linear infinite; }
@keyframes ag-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.2px); } }
@keyframes ag-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-2px); } }
@keyframes ag-blink { 0%, 92%, 100% { transform: scaleY(1); } 95% { transform: scaleY(.1); } }
@keyframes ag-wave { 0%, 60%, 100% { transform: rotate(0); } 10%, 30% { transform: rotate(-18deg); } 20%, 40% { transform: rotate(12deg); } }
@keyframes ag-beat { 0%, 40%, 100% { transform: scale(1); } 20% { transform: scale(1.14); } }
@keyframes ag-twinkle { 0%, 100% { transform: rotate(0) scale(1); } 50% { transform: rotate(20deg) scale(.88); } }
@keyframes ag-shake { 0%, 100% { transform: translate(0, 0); } 25% { transform: translate(.3px, -.3px); } 75% { transform: translate(-.3px, .3px); } }
@keyframes ag-flicker { from { transform: scaleY(.7); opacity: .6; } to { transform: scaleY(1.1); opacity: 1; } }
@keyframes ag-draw { 0% { stroke-dashoffset: 20; } 60%, 100% { stroke-dashoffset: 0; } }
@keyframes ag-write { 0% { transform: translateX(-4px); } 60%, 100% { transform: translateX(2px); } }
@keyframes ag-z { 0% { opacity: 0; transform: translate(0, 2px); } 30% { opacity: 1; } 100% { opacity: 0; transform: translate(2px, -4px); } }
@keyframes ag-dots { 0%, 80%, 100% { opacity: .2; } 40% { opacity: 1; } }
@keyframes ag-flash { 0%, 100% { opacity: 1; } 50% { opacity: .3; } }
@keyframes ag-twitch { 0%, 88%, 100% { transform: rotate(0); } 92% { transform: rotate(-12deg); } 96% { transform: rotate(6deg); } }
@keyframes ag-orbit { to { transform: rotate(360deg); } }
.ag-still, .ag-still * { animation: none !important; }
html.reduce-motion [class*="ag-"] { animation: none !important; }
@media (prefers-reduced-motion: reduce) { [class*="ag-"] { animation: none !important; } }`;

/**
 * Animated characters (keys start with "live-"). Parts move with CSS classes
 * from globals.css (ag-*), so they stay crisp at any size, take the agent's
 * color, and stand still for people who reduce motion.
 */
const ANIMATED: Record<string, ReactNode> = {
  "live-hello": (
    <>
      <circle cx="10.5" cy="13.5" r="7" {...stroke} />
      <g className="ag-blink">
        {dot(8.2, 12.4)}
        {dot(12.8, 12.4)}
      </g>
      <path d="M8 15.6c1.4 1.2 3.6 1.2 5 0" {...stroke} />
      <g className="ag-wave">
        <path d="M17.4 9.8l1.2-3.4M19 10.6l1.8-2.8M20 12l2-1.8M16.6 11c1.3-1 3.2-.7 3.8.8.6 1.6-.6 3.2-2.3 3.2" {...stroke} />
      </g>
    </>
  ),
  "live-blink": (
    <g className="ag-bob">
      <circle cx="12" cy="12.5" r="8" {...stroke} />
      <g className="ag-blink">
        {dot(9.3, 11.3)}
        {dot(14.7, 11.3)}
      </g>
      <path d="M9 14.8c1.7 1.6 4.3 1.6 6 0" {...stroke} />
    </g>
  ),
  "live-robot": (
    <g className="ag-bob">
      <rect x="4.5" y="7.5" width="15" height="12.5" rx="4.5" {...stroke} />
      <path d="M12 7.5V4.8" {...stroke} />
      <circle className="ag-flash" cx="12" cy="3.6" r="1.2" fill="currentColor" />
      <g className="ag-blink">
        <circle cx="9.3" cy="13" r="1.3" fill="currentColor" />
        <circle cx="14.7" cy="13" r="1.3" fill="currentColor" />
      </g>
      <path d="M10 16.6h4" {...stroke} />
    </g>
  ),
  "live-ghost": (
    <g className="ag-float">
      <path d="M5.6 20V11a6.4 6.4 0 0 1 12.8 0v9l-2.1-1.6-2.1 1.6-2.2-1.6-2.2 1.6-2.1-1.6z" {...stroke} />
      <g className="ag-blink">
        {dot(9.6, 11.2)}
        {dot(14.4, 11.2)}
      </g>
    </g>
  ),
  "live-heart": (
    <path className="ag-beat" d="M12 20s-7.2-4.4-7.2-9.8A4.1 4.1 0 0 1 12 7.7a4.1 4.1 0 0 1 7.2 2.5C19.2 15.6 12 20 12 20z" {...stroke} />
  ),
  "live-star": (
    <path className="ag-twinkle" d="M12 3.5l2.5 5.3 5.8.7-4.3 4 1.1 5.7L12 16.4l-5.1 2.8 1.1-5.7-4.3-4 5.8-.7z" {...stroke} />
  ),
  "live-rocket": (
    <>
      <g className="ag-shake">
        <path d="M12 3c3 2.2 4.2 5.6 3.6 9.6l-1.6 2.4h-4l-1.6-2.4C7.8 8.6 9 5.2 12 3z" {...stroke} />
        <circle cx="12" cy="9" r="1.5" {...stroke} />
        <path d="M8.6 12.6 6.4 15l2.6.4M15.4 12.6l2.2 2.4-2.6.4" {...stroke} />
      </g>
      <path className="ag-flicker" d="M10.6 15.8 12 20l1.4-4.2" {...stroke} />
    </>
  ),
  "live-pen": (
    <>
      <path className="ag-draw" d="M3.5 18.5c2-1.6 3.4-1.6 4.6 0s2.6 1.6 4.4 0" {...stroke} />
      <g className="ag-write">
        <path d="M14.5 13.5 19 5.4a1.4 1.4 0 0 1 2.4 1.4l-4.6 8.1-2.6 1.1z" {...stroke} />
      </g>
    </>
  ),
  "live-sleepy": (
    <>
      <circle cx="10.5" cy="13.5" r="7" {...stroke} />
      <path d="M7.4 12.6c.5.5 1.4.5 1.9 0M11.7 12.6c.5.5 1.4.5 1.9 0M9.3 16.2h2.4" {...stroke} />
      <path className="ag-z" d="M16.4 3.8h3.2l-3.2 3.4h3.2" {...stroke} />
    </>
  ),
  "live-think": (
    <>
      <circle cx="10" cy="13.5" r="7" {...stroke} />
      {dot(7.8, 12.6)}
      {dot(12.2, 12.6)}
      <path d="M8.4 16.2h3.2" {...stroke} />
      <circle className="ag-dot" cx="16.6" cy="5.4" r="1" fill="currentColor" />
      <circle className="ag-dot ag-d2" cx="19.2" cy="5.4" r="1" fill="currentColor" />
      <circle className="ag-dot ag-d3" cx="21.8" cy="5.4" r="1" fill="currentColor" />
    </>
  ),
  "live-bolt": <path className="ag-flash" d="M13 2.8 5.8 13.4h5.4l-1 7.8 7.4-10.8h-5.4z" {...stroke} />,
  "live-cat": (
    <>
      <path className="ag-twitch" d="M5.5 11V4.8l4 3.1" {...stroke} />
      <path d="M9.5 7.9a7 7 0 0 1 5 0l4-3.1V11" {...stroke} />
      <circle cx="12" cy="13.6" r="6.8" {...stroke} />
      <g className="ag-blink">
        {dot(9.5, 12.8)}
        {dot(14.5, 12.8)}
      </g>
      <path d="M11.2 15.3h1.6l-.8.8z" {...stroke} />
    </>
  ),
  "live-orbit": (
    <>
      <path d="M12 5.5c4.5 0 6.5 2 6.5 6.5s-2 6.5-6.5 6.5-6.5-2-6.5-6.5 2-6.5 6.5-6.5z" {...stroke} />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <g className="ag-orbit">
        <circle cx="12" cy="2.6" r="1.3" fill="currentColor" />
      </g>
    </>
  ),
  "live-music": (
    <g className="ag-hop">
      <path d="M9 17.5V6l9-2v11.5" {...stroke} />
      <circle cx="7" cy="17.5" r="2" {...stroke} />
      <circle cx="16" cy="15.5" r="2" {...stroke} />
    </g>
  ),
};

export const FACE_ICONS = Object.keys(FACES);
export const OBJECT_ICONS = Object.keys(OBJECTS);
export const ANIMATED_ICONS = Object.keys(ANIMATED);

/** The Squircle agent glyph: the default icon. */
function Glyph({ size }: { size: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" className="shrink-0">
      <path d="M12 3.5c5.9 0 8.5 2.6 8.5 8.5s-2.6 8.5-8.5 8.5-8.5-2.6-8.5-8.5 2.6-8.5 8.5-8.5z" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
    </svg>
  );
}

/**
 * Draws an agent icon by name; unknown or empty names draw the glyph.
 * still stops an animated icon (small marks in busy lists stay calm).
 */
export function AgentIcon({ icon, size, still }: { icon?: string; size: number; still?: boolean }) {
  if (icon && ANIMATED[icon]) {
    return (
      <>
        <style href="squircle-agent-icons" precedence="medium">
          {ANIMATION_CSS}
        </style>
        <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" className={still ? "ag-still shrink-0" : "shrink-0"} style={{ overflow: "visible" }}>
          {ANIMATED[icon]}
        </svg>
      </>
    );
  }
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
export const iconLabel = (icon: string) => {
  if (!icon) return "Squircle";
  const words = icon.replace(/^live-/, "").replace(/-icon$/, "").replace(/-/g, " ");
  return `${words.charAt(0).toUpperCase()}${words.slice(1)}${icon.startsWith("live-") ? " (animated)" : ""}`;
};

/** Every icon by group, for pickers. */
export const ICON_GROUPS: { title: string; icons: string[] }[] = [
  { title: "Animated", icons: ANIMATED_ICONS },
  { title: "Characters", icons: FACE_ICONS },
  { title: "Objects", icons: ["", ...OBJECT_ICONS] },
];

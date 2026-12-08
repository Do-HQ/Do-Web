import type { ReactNode } from "react";

/*
  The art on a blog post's cover: a flat colour field and one squircle pattern
  running off every edge. Plain SVG with nothing else in it, so the blog's
  pages and the share images (which can't use the site's styles) draw the
  same cover for the same post.
*/

export const INK = "#1b1b1b";
export const PAPER = "#f3efe6";

/**
 * Cover colours: a flat background and a second colour for the sticker and the
 * odd tile. The pattern itself is always ink, so it stands out on all of them.
 */
export const PALETTES = [
  { bg: "#d7ee5a", pop: "#f7a8d8" }, // lime
  { bg: "#c9b8f5", pop: "#d7ee5a" }, // lilac
  { bg: "#b5d4ff", pop: "#e8692a" }, // sky
  { bg: "#f7a8d8", pop: "#b5d4ff" }, // pink
  { bg: "#e8692a", pop: PAPER }, // orange, the brand accent
  { bg: "#ffd24a", pop: "#c9b8f5" }, // yellow
  { bg: PAPER, pop: "#e8692a" }, // paper
] as const;

/**
 * The patterns a cover can be drawn with. All are squircles in thick ink on a
 * flat colour, running off the edges. A post gets one from its address:
 * the same post always gets the same pattern and colours.
 */
export const COVER_KINDS = ["bricks", "rings", "tiles", "giants", "chain", "checker", "pills", "diagonal"] as const;
export type CoverKind = (typeof COVER_KINDS)[number];

/** What a pattern is drawn with. `seed` is the post's own number, for the small choices. */
type Art = { bg: string; pop: string; seed: number };

export function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** A number from 0 to n - 1 that is always the same for the same seed and i. */
function roll(seed: number, i: number, n: number) {
  let x = Math.imul(seed + i + 1, 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
  return ((x ^ (x >>> 13)) >>> 0) % n;
}

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** A squircle filling the given box. With `line`, it gets an ink outline drawn inside the box. */
function Sq({ x, y, w, h = w, fill = "none", line = 0 }: { x: number; y: number; w: number; h?: number; fill?: string; line?: number }) {
  const r = Math.min(w, h) * 0.35 - line / 2;
  return <rect x={x + line / 2} y={y + line / 2} width={w - line} height={h - line} rx={r} fill={fill} stroke={line ? INK : undefined} strokeWidth={line || undefined} />;
}

/** Rows of big outlined squircles, each row shifted half a step like bricks. */
function bricks() {
  return (
    <g fill="none" stroke={INK} strokeWidth="26">
      {[-40, 150, 340].map((y, r) => range(6).map((c) => <rect key={`${r}-${c}`} x={-270 + c * 210 + (r % 2) * 105} y={y} width="170" height="150" rx="52" />))}
    </g>
  );
}

/** Squircles inside squircles, spreading out from a coloured middle until they leave the cover. */
function rings({ pop, seed }: Art) {
  const cx = 240 + roll(seed, 0, 3) * 60;
  return range(11).map((i) => {
    const half = 66 + i * 52;
    return <Sq key={i} x={cx - half} y={225 - half} w={half * 2} fill={i === 0 ? pop : "none"} line={26} />;
  });
}

/** A tight grid of small solid squircles. A few are coloured and a few are only outlined. */
function tiles({ pop, seed }: Art) {
  return range(6).map((r) =>
    range(10).map((c) => {
      const pick = roll(seed, r * 10 + c, 12);
      return <Sq key={`${r}-${c}`} x={-38 + c * 90} y={-33 + r * 90} w={66} fill={pick === 0 ? pop : pick === 1 ? "none" : INK} line={pick < 2 ? 10 : 0} />;
    }),
  );
}

/** Three huge squircles, each mostly off the cover: one solid, one coloured, one outlined. */
function giants({ pop }: Art) {
  return (
    <>
      <Sq x={-150} y={-150} w={520} fill={INK} />
      <Sq x={540} y={-210} w={320} fill={pop} line={40} />
      <Sq x={410} y={150} w={540} line={40} />
    </>
  );
}

/** Rows of squircle links joined by short bars, like chains. */
function chain({ bg }: Art) {
  return range(4).map((r) =>
    range(5).map((c) => {
      const cx = -115 + c * 230 + (r % 2) * 115;
      const cy = -15 + r * 150;
      return (
        <g key={`${r}-${c}`}>
          <Sq x={cx - 86} y={cy - 61} w={172} h={122} line={22} />
          {/* The bar to the next link, with a thin gap around it so it reads as passing over. */}
          <rect x={cx + 30} y={cy - 15} width="170" height="30" rx="11" fill={INK} stroke={bg} strokeWidth="8" />
        </g>
      );
    }),
  );
}

/** A board of squircles, every other one solid and the rest outlined. */
function checker() {
  return range(4).map((r) => range(6).map((c) => <Sq key={`${r}-${c}`} x={-33 + c * 150} y={-58 + r * 150} w={116} fill={(r + c) % 2 ? "none" : INK} line={(r + c) % 2 ? 20 : 0} />));
}

/** Rows of bars of different lengths, like a timeline. Most are solid, some outlined, some coloured. */
function pills({ pop, seed }: Art) {
  const widths = [96, 150, 210, 290];
  return range(5).map((r) => {
    const row = [];
    let x = -20 - roll(seed, r * 40, 120);
    for (let k = 0; x < 800; k++) {
      const w = widths[roll(seed, r * 40 + k + 1, widths.length)]!;
      const pick = roll(seed, r * 40 + k + 20, 7);
      row.push(<Sq key={`${r}-${k}`} x={x} y={-17 + r * 104} w={w} h={68} fill={pick === 0 ? pop : pick < 3 ? "none" : INK} line={pick < 3 ? 14 : 0} />);
      x += w + 24;
    }
    return row;
  });
}

/** Solid squircles in slanted rows, each row shifted half a step, with the odd one coloured. */
function diagonal({ pop, seed }: Art) {
  return (
    <g transform="rotate(-18 400 225)">
      {range(7).map((r) =>
        range(9).map((c) => {
          const colored = roll(seed, r * 9 + c, 8) === 0;
          return <Sq key={`${r}-${c}`} x={-255 + c * 150 + (r % 2) * 75} y={-280 + r * 150} w={110} fill={colored ? pop : INK} line={colored ? 14 : 0} />;
        }),
      )}
    </g>
  );
}

export const DRAW: Record<CoverKind, (art: Art) => ReactNode> = { bricks, rings, tiles, giants, chain, checker, pills, diagonal };

/** How far the sticker leans, in degrees. Never flat. */
export const TILTS = [-4, -3, -2, 2, 3, 4] as const;

/** The topic's name on a tilted label in the bottom right corner. `scale` shrinks it for big covers. */
export function Sticker({ label, fill, tilt, scale }: { label: string; fill: string; tilt: number; scale: number }) {
  // Wide enough for the label, and never wider than the cover: very long names get smaller type.
  const natural = Math.max(150, label.length * 24 + 56);
  const s = Math.min(scale, 640 / natural);
  const w = natural * s;
  const h = 88 * s;
  return (
    <g transform={`translate(${768 - w} ${402 - h}) rotate(${tilt} ${w / 2} ${h / 2})`}>
      <rect width={w} height={h} rx={30 * s} fill={fill} stroke={INK} strokeWidth={6 * s} />
      <text x={w / 2} y={h / 2 + 12.5 * s} textAnchor="middle" fontSize={34 * s} fontWeight="700" letterSpacing={2 * s} fill={INK} style={{ fontFamily: "var(--font-geist-sans), system-ui, sans-serif" }}>
        {label}
      </text>
    </g>
  );
}

/** The colours, pattern and tilt a post's address works out to: always the same for the same post. */
export function coverLook(slug: string) {
  // Split the number three ways so colours, pattern and tilt don't follow each other.
  const seed = hash(slug);
  const { bg, pop } = PALETTES[seed % PALETTES.length]!;
  const kind = COVER_KINDS[Math.floor(seed / PALETTES.length) % COVER_KINDS.length]!;
  const tilt = TILTS[Math.floor(seed / (PALETTES.length * COVER_KINDS.length)) % TILTS.length]!;
  return { seed, bg, pop, kind, tilt };
}

/** What goes inside the cover's 800 by 450 drawing: the colour field and the pattern, without the sticker. */
export function CoverPattern({ slug }: { slug: string }) {
  const { seed, bg, pop, kind } = coverLook(slug);
  return (
    <>
      <rect width="800" height="450" fill={bg} />
      {DRAW[kind]({ bg, pop, seed })}
    </>
  );
}

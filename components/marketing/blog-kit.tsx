import Link from "next/link";
import { Besley } from "next/font/google";
import type { Post } from "@/lib/server/blog";
import { postDay } from "@/lib/server/blog";
import { cn } from "@/lib/utils";

/*
  The blog is the one colorful corner of the site: a serif for headlines and a
  bright cover on every post. Everything else keeps the site's type and tokens.
*/
const besley = Besley({ subsets: ["latin"], variable: "--font-blog", display: "swap" });

/** Put on the blog's outermost element, so `serif` has a font to use. */
export const blogFont = besley.variable;
/** Blog headlines. */
export const serif = "font-[family-name:var(--font-blog),Georgia,serif] font-normal tracking-[-0.015em] text-ink";

/* ---------- Covers ---------- */

const INK = "#1b1b1b";
const PAPER = "#f3efe6";
/** Background, main shape, sticker. */
const PALETTES = [
  ["#d7ee5a", INK, "#f7a8d8"],
  ["#c9b8f5", INK, "#d7ee5a"],
  ["#b5d4ff", "#e8692a", PAPER],
  ["#f7a8d8", INK, "#b5d4ff"],
  ["#e8692a", PAPER, "#d7ee5a"],
  ["#ffd24a", INK, "#c9b8f5"],
] as const;

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/**
 * A post's cover. Its own picture when it has one; otherwise one is drawn from
 * the post's address, so every post gets the same cover each time and no two
 * neighbours look alike. The shapes are squircles, like the logo.
 */
export function PostCover({ post, className, priority }: { post: Pick<Post, "slug" | "topic" | "cover">; className?: string; priority?: boolean }) {
  const frame = cn("block aspect-[16/9] w-full overflow-hidden rounded-[6px]", className);
  if (post.cover) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={post.cover} alt="" loading={priority ? "eager" : "lazy"} className={cn(frame, "object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10")} />;
  }
  const h = hash(post.slug);
  const [bg, main, sticker] = PALETTES[h % PALETTES.length]!;
  const kind = (h >>> 8) % 3;
  const tilt = ((h >>> 12) % 9) - 4;
  const label = post.topic.toUpperCase();
  const w = Math.max(150, label.length * 21 + 56);
  return (
    <svg aria-hidden viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" className={frame}>
      <rect width="800" height="450" fill={bg} />
      {kind === 0 && (
        // Rows of outlined squircles running off the edges.
        <g fill="none" stroke={main} strokeWidth="26">
          {[-40, 150, 340].map((y, r) =>
            [-60, 150, 360, 570, 780].map((x) => <rect key={`${x}-${y}`} x={x + (r % 2) * 105} y={y} width="170" height="150" rx="52" />),
          )}
        </g>
      )}
      {kind === 1 && (
        // One big squircle and what it's circling back to.
        <g>
          <rect x="70" y="-70" width="430" height="430" rx="140" fill={main} transform="rotate(-8 285 145)" />
          <circle cx="560" cy="300" r="170" fill={sticker} />
          <rect x="250" y="150" width="250" height="250" rx="84" fill="none" stroke={bg} strokeWidth="22" />
        </g>
      )}
      {kind === 2 && (
        // A stack of tasks, the top one done.
        <g>
          <rect x="-40" y="250" width="900" height="260" fill={main} transform="rotate(-6 400 380)" />
          {[70, 170, 270].map((y, i) => (
            <g key={y} transform={`translate(${120 + i * 26} ${y})`}>
              <rect width="420" height="78" rx="26" fill={PAPER} />
              <rect x="22" y="21" width="36" height="36" rx="12" fill={i === 0 ? INK : "none"} stroke={INK} strokeWidth="5" />
              <rect x="80" y="31" width={i === 1 ? 220 : 280} height="16" rx="8" fill={INK} opacity={i === 0 ? 0.35 : 0.85} />
            </g>
          ))}
        </g>
      )}
      <g transform={`translate(${770 - w} 300) rotate(${tilt} ${w / 2} 44)`}>
        <rect width={w} height="88" rx="30" fill={kind === 1 ? PAPER : sticker} stroke={INK} strokeWidth="6" />
        <text x={w / 2} y="57" textAnchor="middle" fontSize="34" fontWeight="700" letterSpacing="2" fill={INK} style={{ fontFamily: "var(--font-geist-sans), system-ui, sans-serif" }}>
          {label}
        </text>
      </g>
    </svg>
  );
}

/* ---------- Bylines and cards ---------- */

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/** Who wrote it and when. */
export function Byline({ post, className }: { post: Pick<Post, "author" | "date">; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2 text-[13px] text-muted", className)}>
      {post.author && (
        <>
          <span aria-hidden className="inline-flex size-5 shrink-0 items-center justify-center rounded-[6px] bg-person text-[9px] font-semibold text-person-ink">
            {initialsOf(post.author)}
          </span>
          <span className="font-medium text-ink-2">{post.author}</span>
          <span aria-hidden>·</span>
        </>
      )}
      <time dateTime={post.date} className="tabular-nums">
        {postDay(post.date)}
      </time>
    </span>
  );
}

/** A post in a row of posts: cover, headline, two lines of summary, byline. */
export function PostCard({ post }: { post: Post }) {
  return (
    <Link href={`/blog/${post.slug}`} className="group flex min-w-0 flex-col outline-none">
      <PostCover post={post} className="transition-opacity duration-150 group-hover:opacity-90 group-focus-visible:opacity-90" />
      <span className={cn(serif, "mt-4 text-balance text-[21px] leading-[1.2] decoration-from-font underline-offset-4 group-hover:underline group-focus-visible:underline")}>{post.title}</span>
      <span className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-muted">{post.summary}</span>
      <Byline post={post} className="mt-3" />
    </Link>
  );
}

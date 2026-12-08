import Link from "next/link";
import { Besley } from "next/font/google";
import { type Post, postDay } from "@/lib/blog-post";
import { cn } from "@/lib/utils";
import { CoverPattern, Sticker, coverLook } from "./cover-art";

/*
  The blog is the one colorful corner of the site: a serif for headlines and a
  bright cover on every post. Everything else keeps the site's type and tokens.
*/
const besley = Besley({ subsets: ["latin"], variable: "--font-blog", display: "swap" });

/** Put on the blog's outermost element, so `serif` has a font to use. */
export const blogFont = besley.variable;
/** Blog headlines. */
export const serif = "font-[family-name:var(--font-blog),Georgia,serif] font-normal tracking-[-0.015em] text-ink";

/** How a post's body is set: the same on the post page and in the admin's preview. */
export const articleClass =
  "flex min-w-0 flex-col gap-[1.1em] text-[17px] leading-[1.7] text-ink-2 [&_a]:text-accent-ink [&_a]:underline [&_a]:decoration-from-font [&_a]:underline-offset-2 [&_h2]:mt-7 [&_h2]:scroll-mt-8 [&_h2]:text-balance [&_h2]:font-[family-name:var(--font-blog),Georgia,serif] [&_h2]:text-[26px] [&_h2]:font-normal [&_h2]:leading-[1.2] [&_h2]:tracking-[-0.015em] [&_h2]:text-ink [&_h3]:mt-2 [&_h3]:text-[16px] [&_h3]:font-semibold [&_h3]:leading-snug [&_h3]:text-ink [&_li]:mt-1.5 [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-medium [&_strong]:text-ink [&_ul]:list-disc [&_ul]:pl-5";

/* ---------- Covers ---------- */

/**
 * A post's cover. Its own picture when it has one; otherwise one is drawn from
 * the post's address, so every post gets the same cover each time. The shapes
 * are squircles, like the logo. Pass `large` where the cover is shown big (the
 * featured post, the post's own page) so the sticker stays the size it is on a card.
 */
export function PostCover({ post, className, priority, large = false }: { post: Pick<Post, "slug" | "topic" | "cover">; className?: string; priority?: boolean; large?: boolean }) {
  const frame = cn("block aspect-[16/9] w-full overflow-hidden rounded-[6px]", className);
  if (post.cover) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={post.cover} alt="" loading={priority ? "eager" : "lazy"} className={cn(frame, "object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10")} />;
  }
  const { pop, tilt } = coverLook(post.slug);
  return (
    <svg aria-hidden viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice" className={frame}>
      <CoverPattern slug={post.slug} />
      <Sticker label={post.topic.toUpperCase()} fill={pop} tilt={tilt} scale={large ? 0.5 : 1} />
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

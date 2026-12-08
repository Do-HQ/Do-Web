import type { Metadata } from "next";
import Link from "next/link";
import { SITE_COLUMN } from "@/components/marketing/site-chrome";
import { allPosts, postDate } from "@/lib/server/blog";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Blog",
  description: "What we shipped, how we work with agents, and what we learned along the way.",
  alternates: { canonical: "/blog" },
};

/** The newest post leads; the rest follow as a list. Posts live in content/blog. */
export default function BlogPage() {
  const [first, ...rest] = allPosts();
  return (
    <main className={cn(SITE_COLUMN, "flex-1 pb-16 pt-14")}>
      <h1 className="text-balance text-[32px] font-semibold leading-[1.1] tracking-[-0.03em]">Blog</h1>
      <p className="mt-3 max-w-[520px] text-pretty text-[15px] leading-relaxed text-ink-2">
        What we shipped, how we work with agents, and what we learned along the way.
      </p>

      {!first && <p className="mt-10 text-[13px] text-muted">The first post is on its way.</p>}

      {first && (
        <Link
          href={`/blog/${first.slug}`}
          className="-mx-4 mt-8 flex flex-col gap-2.5 rounded-[16px] bg-hover-soft p-4 transition-colors duration-150 hover:bg-hover sm:-mx-5 sm:p-5 sm:py-6"
        >
          <span className="flex gap-2.5 text-[12px] text-muted">
            <span className="font-medium text-accent-ink">{first.topic}</span>
            <time dateTime={first.date}>{postDate(first.date)}</time>
          </span>
          <span className="max-w-[720px] text-balance text-[22px] font-semibold leading-[1.2] tracking-[-0.02em] text-ink">{first.title}</span>
          <span className="max-w-[560px] text-pretty text-[14px] leading-relaxed text-ink-2">{first.summary}</span>
          <span className="text-[13px] text-muted">
            {first.author ? `${first.author} · ` : ""}
            {first.minutes} min read
          </span>
        </Link>
      )}

      {rest.length > 0 && (
        <ul className="-mx-3 mt-3 flex flex-col">
          {rest.map((p) => (
            <li key={p.slug}>
              <Link href={`/blog/${p.slug}`} className="flex flex-wrap gap-x-6 gap-y-1.5 rounded-[10px] px-3 py-4 transition-colors duration-150 hover:bg-hover-soft">
                <time dateTime={p.date} className="w-[124px] shrink-0 whitespace-nowrap pt-0.5 text-[12px] tabular-nums text-muted">
                  {postDate(p.date)}
                </time>
                <span className="flex min-w-0 flex-[1_1_320px] flex-col gap-1">
                  <span className="text-[15px] font-medium text-ink">{p.title}</span>
                  <span className="max-w-[560px] text-pretty text-[13px] leading-relaxed text-muted">{p.summary}</span>
                </span>
                <span className="pt-0.5 text-[12px] text-muted">{p.topic}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

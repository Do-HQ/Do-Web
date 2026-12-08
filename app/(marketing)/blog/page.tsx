import type { Metadata } from "next";
import Link from "next/link";
import { Byline, PostCard, PostCover, headline } from "@/components/marketing/blog-kit";
import { BlogShell } from "@/components/marketing/blog-shell";
import { ArrowRight } from "@/components/ui/icons";
import { allPosts, allTopics } from "@/lib/server/blog";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Blog",
  description: "What we shipped, how we work with agents, and what we learned along the way.",
  alternates: { canonical: "/blog" },
};

/** The newest post leads, then each topic's latest three. Posts are written in /admin. */
export default async function BlogPage() {
  const [first] = await allPosts();
  const topics = await allTopics();
  return (
    <BlogShell>
      {!first && <p className="text-[13px] text-muted">The first post is on its way.</p>}

      {first && (
        <Link href={`/blog/${first.slug}`} className="group flex flex-col outline-none">
          <PostCover post={first} priority large className="aspect-[1.9] transition-opacity duration-150 group-hover:opacity-90 group-focus-visible:opacity-90" />
          <h1 className={cn(headline, "mt-6 max-w-[720px] text-balance text-[28px] leading-[1.12] decoration-from-font underline-offset-[6px] group-hover:underline group-focus-visible:underline sm:text-[36px]")}>{first.title}</h1>
          <p className="mt-3 max-w-[640px] text-pretty text-[17px] leading-snug text-muted">{first.summary}</p>
          <Byline post={first} className="mt-4" />
        </Link>
      )}

      {topics.map((t) => (
        <section key={t.slug} className="mt-20">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className={cn(headline, "text-[22px] leading-none")}>{t.name}</h2>
            <Link href={`/blog/topic/${t.slug}`} className="group -mr-2 inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-[13px] text-muted outline-none transition-colors duration-150 hover:text-ink focus-visible:text-ink">
              View all
              <ArrowRight size={13} className="transition-transform duration-150 group-hover:translate-x-0.5" />
            </Link>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {t.posts.slice(0, 3).map((p) => (
              <PostCard key={p.slug} post={p} />
            ))}
          </div>
        </section>
      ))}
    </BlogShell>
  );
}

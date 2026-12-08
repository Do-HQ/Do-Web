import type { Metadata } from "next";
import Link from "next/link";
import { SITE_COLUMN } from "@/components/marketing/site-chrome";
import { Button } from "@/components/ui/button";
import { Plus } from "@/components/ui/icons";
import { postDay, type StoredPost } from "@/lib/blog-post";
import { requireSiteAdmin } from "@/lib/server/admin";
import { backend } from "@/lib/server/backend";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Posts" };

/** Every post, drafts included, newest first. */
export default async function AdminBlogPage() {
  const session = await requireSiteAdmin();
  const { posts } = await backend<{ posts: StoredPost[] }>("/v1/admin/blog/posts", { session });
  const drafts = posts.filter((p) => !p.published).length;
  return (
    <main className={cn(SITE_COLUMN, "flex-1 pb-20 pt-12")}>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-semibold leading-[1.1] tracking-[-0.03em]">Posts</h1>
          <p className="mt-2 text-[13px] text-muted">
            {posts.length === 0 ? "Nothing written yet." : `${posts.length - drafts} published${drafts ? `, ${drafts} ${drafts === 1 ? "draft" : "drafts"}` : ""}.`}
          </p>
        </div>
        <Button asChild variant="accent" size="lg" className="active:scale-[0.96]">
          <Link href="/admin/blog/new">
            <Plus size={14} />
            New post
          </Link>
        </Button>
      </div>

      {posts.length === 0 ? (
        <p className="mt-12 max-w-[420px] text-pretty text-[14px] leading-relaxed text-ink-2">Posts you write here appear on the blog once you publish them. Start with New post, or bring in a Markdown file from there.</p>
      ) : (
        <ul className="-mx-3 mt-8 flex flex-col">
          {posts.map((p) => (
            <li key={p.id}>
              <Link href={`/admin/blog/${p.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-1 rounded-[10px] px-3 py-3 outline-none transition-colors duration-150 hover:bg-hover-soft focus-visible:bg-hover-soft">
                <span className="flex min-w-0 flex-[1_1_320px] flex-col gap-0.5">
                  <span className="truncate text-[14px] font-medium text-ink">{p.title}</span>
                  <span className="truncate text-[12px] text-muted">/blog/{p.slug}</span>
                </span>
                <span className="w-[88px] text-[12px] text-muted">{p.topic}</span>
                <time dateTime={p.date} className="w-[92px] whitespace-nowrap text-[12px] tabular-nums text-muted">
                  {postDay(p.date)}
                </time>
                <span className={cn("w-[76px] rounded-md px-1.5 py-0.5 text-center text-[11px] font-medium", p.published ? "bg-accent-soft text-accent-ink" : "bg-hover text-muted")}>{p.published ? "Published" : "Draft"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}

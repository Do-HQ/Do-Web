import Link from "next/link";
import { allTopics } from "@/lib/server/blog";
import { cn } from "@/lib/utils";
import { blogFont, serif } from "./blog-kit";
import { BlogTopics } from "./blog-topics";
import { SITE_COLUMN } from "./site-chrome";

/** The blog's list pages: its name and topics down the left, the posts on the right. */
export async function BlogShell({ children }: { children: React.ReactNode }) {
  const topics = (await allTopics()).map(({ slug, name }) => ({ slug, name }));
  return (
    <main className={cn(SITE_COLUMN, blogFont, "grid flex-1 grid-cols-1 gap-x-12 gap-y-8 pb-20 pt-12 md:grid-cols-[168px_minmax(0,1fr)]")}>
      <div className="flex flex-col gap-4 md:sticky md:top-8 md:self-start">
        <Link href="/blog" className={cn(serif, "self-start rounded-sm text-[32px] leading-none")}>
          Blog
        </Link>
        <BlogTopics topics={topics} />
      </div>
      <div className="min-w-0">{children}</div>
    </main>
  );
}

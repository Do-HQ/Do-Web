import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostSections } from "@/components/marketing/post-sections";
import { SITE_COLUMN } from "@/components/marketing/site-chrome";
import { Byline, PostCard, PostCover, articleClass, headline } from "@/components/marketing/blog-kit";
import { allPosts, getPost, topicSlug } from "@/lib/server/blog";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };


export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost((await params).slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.summary,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      siteName: "Squircle",
      locale: "en_US",
      title: post.title,
      description: post.summary,
      url: `/blog/${post.slug}`,
      publishedTime: post.date,
    },
  };
}

const crumb = "rounded-md px-1.5 py-1 outline-none transition-colors duration-150 hover:text-ink focus-visible:text-ink";

export default async function PostPage({ params }: Props) {
  const post = await getPost((await params).slug);
  if (!post) notFound();
  const more = (await allPosts())
    .filter((p) => p.slug !== post.slug)
    .slice(0, 3);

  return (
    <main className={cn(SITE_COLUMN, "flex-1 pb-20 pt-12")}>
      <header className="flex flex-col items-center text-center">
        <nav aria-label="Where this post is" className="flex items-center gap-0.5 text-[13px] text-muted">
          <Link href="/blog" className={crumb}>
            Blog
          </Link>
          <span aria-hidden>/</span>
          <Link href={`/blog/topic/${topicSlug(post.topic)}`} className={crumb}>
            {post.topic}
          </Link>
        </nav>
        <h1 className={cn(headline, "mt-4 max-w-[860px] text-balance text-[32px] leading-[1.1] sm:text-[44px]")}>{post.title}</h1>
        <span className="mt-6 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[13px] text-muted">
          <Byline post={post} />
          <span aria-hidden>·</span>
          <span>{post.minutes} min read</span>
        </span>
      </header>

      <PostCover post={post} priority large className="mt-12 aspect-[1.9]" />

      {/* The post fills the page's column; its sections sit beside it on wide screens. */}
      <div className="mt-10 grid grid-cols-1 gap-x-12 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="min-w-0">
          {post.summary && <p className="text-pretty text-[20px] leading-[1.45] text-ink">{post.summary}</p>}
          {/* The post is our own Markdown, written in /admin and turned into HTML with everything else escaped. */}
          <article
            className={cn("mt-6", articleClass)}
            dangerouslySetInnerHTML={{ __html: post.html }}
          />
        </div>

        {post.sections.length > 1 && (
          <aside className="sticky top-8 hidden self-start lg:block">
            <PostSections sections={post.sections} />
          </aside>
        )}
      </div>

      {more.length > 0 && (
        <section className="mt-24">
          <h2 className={cn(headline, "text-[22px] leading-none")}>Keep reading</h2>
          <div className="mt-6 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((p) => (
              <PostCard key={p.slug} post={p} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
}

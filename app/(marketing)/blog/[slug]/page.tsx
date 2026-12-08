import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PostSections } from "@/components/marketing/post-sections";
import { SITE_COLUMN } from "@/components/marketing/site-chrome";
import { ArrowRight } from "@/components/ui/icons";
import { allPosts, getPost, postDate } from "@/lib/server/blog";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

// Only the posts in content/blog exist; anything else is a 404.
export const dynamicParams = false;
export const generateStaticParams = () => allPosts().map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = getPost((await params).slug);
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
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Squircle: a workspace where people and AI agents work together" }],
    },
  };
}

const side = "rounded-md px-2.5 py-2 text-[13px] text-muted transition-colors duration-150 hover:bg-hover hover:text-ink";

export default async function PostPage({ params }: Props) {
  const post = getPost((await params).slug);
  if (!post) notFound();
  const more = allPosts()
    .filter((p) => p.slug !== post.slug)
    .slice(0, 2);

  return (
    <main className={cn(SITE_COLUMN, "flex-1 pb-16 pt-10")}>
      <Link href="/blog" className={cn(side, "-ml-2.5 inline-flex items-center gap-1.5")}>
        <ArrowRight size={14} className="rotate-180" />
        All posts
      </Link>

      <div className="mt-5 flex flex-wrap gap-x-2.5 gap-y-1 text-[13px] text-muted">
        <span className="font-medium text-accent-ink">{post.topic}</span>
        <time dateTime={post.date}>{postDate(post.date)}</time>
        <span>{post.minutes} min read</span>
      </div>
      <h1 className="mt-3 max-w-[760px] text-balance text-[28px] font-semibold leading-[1.15] tracking-[-0.03em] sm:text-[36px]">{post.title}</h1>
      {post.summary && <p className="mt-3.5 max-w-[620px] text-pretty text-[17px] leading-relaxed text-ink-2">{post.summary}</p>}
      {post.author && (
        <p className="mt-5 text-[13px] text-muted">
          By <span className="font-medium text-ink">{post.author}</span>
          {post.role ? `, ${post.role}` : ""}
        </p>
      )}

      <div className="mt-10 flex items-start justify-between gap-x-16">
        {/* The post is our own Markdown from content/blog, turned into HTML with everything else escaped. */}
        <article
          className="flex min-w-0 max-w-[620px] flex-1 flex-col gap-[1.1em] text-[16px] leading-[1.7] text-ink-2 [&_a]:text-accent-ink [&_a]:underline [&_a]:decoration-from-font [&_a]:underline-offset-2 [&_h2]:mt-5 [&_h2]:scroll-mt-8 [&_h2]:text-balance [&_h2]:text-[21px] [&_h2]:font-semibold [&_h2]:leading-[1.25] [&_h2]:tracking-[-0.02em] [&_h2]:text-ink [&_h3]:mt-2 [&_h3]:text-[16px] [&_h3]:font-semibold [&_h3]:leading-snug [&_h3]:text-ink [&_li]:mt-1.5 [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_strong]:font-medium [&_strong]:text-ink [&_ul]:list-disc [&_ul]:pl-5"
          dangerouslySetInnerHTML={{ __html: post.html }}
        />

        {/* Beside the post on wide screens, and it stays in view while you read. */}
        {post.sections.length > 1 && (
          <aside className="sticky top-8 hidden w-[240px] shrink-0 lg:block">
            <PostSections sections={post.sections} />
          </aside>
        )}
      </div>

      {more.length > 0 && (
        <>
          <h2 className="mt-16 text-[15px] font-semibold">Keep reading</h2>
          <div className="-mx-4 mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
            {more.map((p) => (
              <Link key={p.slug} href={`/blog/${p.slug}`} className="flex min-w-0 flex-col gap-1.5 rounded-[12px] p-4 transition-colors duration-150 hover:bg-hover-soft">
                <span className="text-[12px] text-muted">
                  {p.topic} · <time dateTime={p.date}>{postDate(p.date)}</time>
                </span>
                <span className="text-[15px] font-medium text-ink">{p.title}</span>
                <span className="text-pretty text-[13px] leading-relaxed text-muted">{p.summary}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </main>
  );
}

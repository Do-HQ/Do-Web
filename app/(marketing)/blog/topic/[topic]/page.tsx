import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostCard, serif } from "@/components/marketing/blog-kit";
import { BlogShell } from "@/components/marketing/blog-shell";
import { allTopics } from "@/lib/server/blog";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ topic: string }> };

// Only topics that have posts exist; anything else is a 404.
export const dynamicParams = false;
export const generateStaticParams = () => allTopics().map((t) => ({ topic: t.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).topic;
  const topic = allTopics().find((t) => t.slug === slug);
  if (!topic) return {};
  return { title: `${topic.name} · Blog`, description: `Posts about ${topic.name.toLowerCase()} from the Squircle blog.`, alternates: { canonical: `/blog/topic/${topic.slug}` } };
}

/** Every post in one topic, newest first. */
export default async function TopicPage({ params }: Props) {
  const slug = (await params).topic;
  const topic = allTopics().find((t) => t.slug === slug);
  if (!topic) notFound();
  return (
    <BlogShell>
      <h1 className={cn(serif, "text-[32px] leading-none md:pt-0.5")}>{topic.name}</h1>
      <div className="mt-8 grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
        {topic.posts.map((p) => (
          <PostCard key={p.slug} post={p} />
        ))}
      </div>
    </BlogShell>
  );
}

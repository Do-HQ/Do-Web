import { getPost, postDay } from "@/lib/server/blog";
import { shareImage, shareSize, shareType } from "@/lib/server/share-image";

// A shared post shows the post: its topic, headline, author and its own cover.
export const alt = "A post on the Squircle blog";
export const size = shareSize;
export const contentType = shareType;

export default async function OpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug).catch(() => null);
  if (!post) return shareImage({ kicker: "Blog", title: "The Squircle blog", cover: "blog-home" });
  return shareImage({
    kicker: `Blog · ${post.topic}`,
    title: post.title,
    note: [post.author, postDay(post.date), `${post.minutes} min read`].filter(Boolean).join(" · "),
    cover: post.slug,
    serif: true,
  });
}

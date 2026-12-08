import { isBlogImage } from "@/lib/blog-post";
import { backendFetch } from "@/lib/server/backend";
import { getPost, postDay } from "@/lib/server/blog";
import { shareImage, shareSize, shareType } from "@/lib/server/share-image";

// A shared post shows the post: its topic, headline, author and its own cover.
export const alt = "A post on the Squircle blog";
export const size = shareSize;
export const contentType = shareType;

/**
 * The post's uploaded cover as a data: address. Only PNG and JPEG: the drawing
 * code can't read WebP, so those posts get the drawn cover instead.
 */
async function coverPicture(cover?: string): Promise<string | undefined> {
  if (!cover || !isBlogImage(cover)) return undefined;
  try {
    const res = await backendFetch(`/v1/blog/images/${cover.split("/").pop()}`, { timeoutMs: 5000 });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || (type !== "image/png" && type !== "image/jpeg")) return undefined;
    return `data:${type};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
  } catch {
    return undefined;
  }
}

export default async function OpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await getPost(slug).catch(() => null);
  if (!post) return shareImage({ kicker: "Blog", title: "The Squircle blog", cover: "blog-home" });
  return shareImage({
    kicker: `Blog · ${post.topic}`,
    title: post.title,
    note: [post.author, postDay(post.date), `${post.minutes} min read`].filter(Boolean).join(" · "),
    cover: post.slug,
    picture: await coverPicture(post.cover),
  });
}

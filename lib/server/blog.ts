import "server-only";
import { cache } from "react";
import { type Post, type StoredPost, toPost, topicSlug } from "@/lib/blog-post";
import { backend, BackendError } from "@/lib/server/backend";

/**
 * The public blog. Posts live in the database and are written from /admin;
 * these read the published ones. Each is asked for once per page.
 */

export type { Post } from "@/lib/blog-post";
export { postDate, postDay, topicSlug } from "@/lib/blog-post";

/** Every published post, newest first. Empty if the server can't be reached, so the page still opens. */
export const allPosts = cache(async (): Promise<Post[]> => {
  try {
    const res = await backend<{ posts: StoredPost[] }>("/v1/blog/posts");
    return res.posts.map(toPost);
  } catch (err) {
    console.error("blog: could not load posts", err);
    return [];
  }
});

/** One published post, or null when there is no such post. */
export const getPost = cache(async (slug: string): Promise<Post | null> => {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return null;
  try {
    return toPost(await backend<StoredPost>(`/v1/blog/posts/${slug}`));
  } catch (err) {
    if (err instanceof BackendError && err.status === 404) return null;
    throw err;
  }
});

/** The topics that have posts, most posts first. */
export async function allTopics(): Promise<{ slug: string; name: string; posts: Post[] }[]> {
  const by = new Map<string, { slug: string; name: string; posts: Post[] }>();
  for (const p of await allPosts()) {
    const slug = topicSlug(p.topic);
    if (!by.has(slug)) by.set(slug, { slug, name: p.topic, posts: [] });
    by.get(slug)!.posts.push(p);
  }
  return [...by.values()].sort((a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name));
}

import "server-only";
import fs from "node:fs";
import path from "node:path";
import { textToHtml } from "@/lib/markdown-lite";

/**
 * The blog. Each post is a Markdown file in content/blog, named for its
 * address (content/blog/hello.md is /blog/hello), starting with:
 *
 *   ---
 *   title: The headline
 *   summary: One or two sentences, shown in lists and when the post is shared.
 *   date: 2026-12-05
 *   topic: Product
 *   author: Ada Okafor        (optional)
 *   role: Engineering         (optional)
 *   cover: /blog/hello.png    (optional: a picture in public/; without one a cover is drawn)
 *   ---
 *
 * Then the post: paragraphs, "## Section" headings, **bold**, *italic*,
 * [links](https://…) and bullet or numbered lists. Posts are read when the
 * site is built, so a new post ships like any other change.
 */

const DIR = path.join(process.cwd(), "content", "blog");

export type Post = {
  slug: string;
  title: string;
  summary: string;
  /** YYYY-MM-DD */
  date: string;
  topic: string;
  author?: string;
  role?: string;
  /** A picture in public/, when the post has its own. */
  cover?: string;
  html: string;
  /** The post's sections, for "In this post". */
  sections: { id: string; title: string }[];
  minutes: number;
};

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function read(file: string): Post | null {
  const raw = fs.readFileSync(path.join(DIR, file), "utf8").replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(raw);
  if (!m) return null;
  const meta: Record<string, string> = {};
  for (const line of m[1]!.split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  if (!meta.title || !/^\d{4}-\d{2}-\d{2}$/.test(meta.date ?? "")) return null;
  const body = m[2]!.trim();
  // "## Section" is the post's top heading level (the title is the page's h1).
  const sections: Post["sections"] = [];
  const html = textToHtml(body.replace(/^##\s+/gm, "# ")).replace(/<h2>(.*?)<\/h2>/g, (_, title: string) => {
    const id = slugify(title) || `section-${sections.length + 1}`;
    sections.push({ id, title: title.replace(/<[^>]+>/g, "") });
    return `<h2 id="${id}">${title}</h2>`;
  });
  return {
    slug: file.replace(/\.md$/, ""),
    title: meta.title,
    summary: meta.summary ?? "",
    date: meta.date!,
    topic: meta.topic || "Product",
    author: meta.author || undefined,
    role: meta.role || undefined,
    cover: meta.cover?.startsWith("/") ? meta.cover : undefined,
    html,
    sections,
    minutes: Math.max(1, Math.round(body.split(/\s+/).length / 220)),
  };
}

let cached: Post[] | undefined;

/** Every post, newest first. */
export function allPosts(): Post[] {
  if (cached && process.env.NODE_ENV === "production") return cached;
  const files = fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => /^[a-z0-9][a-z0-9-]*\.md$/.test(f)) : [];
  cached = files
    .map(read)
    .filter((p): p is Post => p !== null)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.slug.localeCompare(b.slug)));
  return cached;
}

/** A topic's address: "Product" is /blog/topic/product. */
export const topicSlug = (topic: string) => slugify(topic);

/** The topics that have posts, most posts first. */
export function allTopics(): { slug: string; name: string; posts: Post[] }[] {
  const by = new Map<string, { slug: string; name: string; posts: Post[] }>();
  for (const p of allPosts()) {
    const slug = topicSlug(p.topic);
    if (!by.has(slug)) by.set(slug, { slug, name: p.topic, posts: [] });
    by.get(slug)!.posts.push(p);
  }
  return [...by.values()].sort((a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name));
}

export const getPost = (slug: string) => allPosts().find((p) => p.slug === slug);

/** "Dec 5, 2026", for cards. */
export const postDay = (date: string) =>
  new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

/** "December 5, 2026" */
export const postDate = (date: string) =>
  new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

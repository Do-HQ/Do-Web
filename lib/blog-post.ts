import { textToHtml } from "@/lib/markdown-lite";

/*
  A blog post, and how its Markdown becomes a page. Shared by the public blog
  (on the server) and the admin's preview (in the browser), so what you see
  while writing is what gets published.

  A post's body can use paragraphs, "## Section" headings, **bold**, *italic*,
  [links](https://…), bullet or numbered lists, and pictures uploaded from the
  admin: ![what it shows](its address) on a line of its own. Any HTML typed
  into it is shown as text, never run.
*/

/** Where an uploaded blog picture is served. */
export const blogImagePath = (id: string) => `/api/blog/images/${id}`;
const IMAGE_PATH = "/api/blog/images/[0-9a-fA-F-]{36}";
/** Whether a cover is one of our own uploaded pictures. */
export const isBlogImage = (src: string) => new RegExp(`^${IMAGE_PATH}$`).test(src);
// A paragraph that is one uploaded picture. Only our own pictures: the site loads no others.
const PICTURE = new RegExp(`<p>!\\[([^\\]]*)\\]\\((${IMAGE_PATH})\\)</p>`, "g");

/** A post as the API stores it. */
export type StoredPost = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  topic: string;
  author: string;
  role: string;
  /** An uploaded picture's address; empty means a cover is drawn. */
  cover: string;
  /** Markdown. */
  body: string;
  /** YYYY-MM-DD */
  date: string;
  published: boolean;
  updatedAt: string;
};

export type Post = {
  slug: string;
  title: string;
  summary: string;
  /** YYYY-MM-DD */
  date: string;
  topic: string;
  author?: string;
  role?: string;
  cover?: string;
  html: string;
  /** The post's sections, for "In this post". */
  sections: { id: string; title: string }[];
  minutes: number;
};

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/&[a-z]+;/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** A topic's address: "Product" is /blog/topic/product. */
export const topicSlug = (topic: string) => slugify(topic);

// Stands in for "<" while the Markdown is read, so typed HTML comes out as text.
const LT = "";

/** The post's body as HTML, with an id on every section heading. */
export function renderBody(body: string): { html: string; sections: Post["sections"] } {
  const sections: Post["sections"] = [];
  // "## Section" is the post's top heading level (the title is the page's h1).
  const html = textToHtml(body.replace(/</g, LT).replace(/^##\s+/gm, "# "))
    .replaceAll(LT, "&lt;")
    .replace(PICTURE, (_, alt: string, src: string) => `<img src="${src}" alt="${alt.replace(/"/g, "&quot;")}" loading="lazy">`)
    .replace(/<h2>(.*?)<\/h2>/g, (_, title: string) => {
      const id = slugify(title) || `section-${sections.length + 1}`;
      sections.push({ id, title: title.replace(/<[^>]+>/g, "") });
      return `<h2 id="${id}">${title}</h2>`;
    });
  return { html, sections };
}

export const readMinutes = (body: string) => Math.max(1, Math.round(body.trim().split(/\s+/).length / 220));

export function toPost(p: Pick<StoredPost, "slug" | "title" | "summary" | "topic" | "author" | "role" | "cover" | "body" | "date">): Post {
  return {
    slug: p.slug,
    title: p.title,
    summary: p.summary,
    date: p.date,
    topic: p.topic || "Product",
    author: p.author || undefined,
    role: p.role || undefined,
    cover: p.cover || undefined,
    ...renderBody(p.body),
    minutes: readMinutes(p.body),
  };
}

const day = (date: string, month: "short" | "long") => {
  const d = new Date(`${date}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? date : new Intl.DateTimeFormat("en-US", { month, day: "numeric", year: "numeric", timeZone: "UTC" }).format(d);
};
/** "Dec 5, 2026", for cards. */
export const postDay = (date: string) => day(date, "short");
/** "December 5, 2026" */
export const postDate = (date: string) => day(date, "long");

/**
 * A Markdown file with a header between "---" lines (title, summary, date,
 * topic, author, role, cover) as the fields of a post, for bringing in a post
 * written somewhere else. A file without a header is all body.
 */
export function readPostFile(raw: string): Partial<Pick<StoredPost, "title" | "summary" | "date" | "topic" | "author" | "role" | "cover" | "body">> {
  const text = raw.replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
  if (!m) return { body: text.trim() };
  const meta: Record<string, string> = {};
  for (const line of m[1]!.split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  const out: ReturnType<typeof readPostFile> = { body: m[2]!.trim() };
  for (const k of ["title", "summary", "topic", "author", "role", "cover"] as const) if (meta[k]) out[k] = meta[k];
  if (/^\d{4}-\d{2}-\d{2}$/.test(meta.date ?? "")) out.date = meta.date;
  return out;
}

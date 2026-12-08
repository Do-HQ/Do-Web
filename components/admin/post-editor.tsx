"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TextareaAutosize from "react-textarea-autosize";
import { toast } from "sonner";
import { deletePost, savePost, type PostDraft } from "@/app/admin/actions";
import { Byline, PostCover, articleClass, headline } from "@/components/marketing/blog-kit";
import { SITE_COLUMN } from "@/components/marketing/site-chrome";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { ArrowRight, ArrowUpRight, Image as ImageIcon, Trash, Upload } from "@/components/ui/icons";
import { readMinutes, readPostFile, renderBody, slugify, type StoredPost } from "@/lib/blog-post";
import { cn } from "@/lib/utils";

const today = () => new Date().toISOString().slice(0, 10);

const PICTURES = "image/png,image/jpeg,image/webp";

/** Sends a picture to the blog and answers with its address, or says what went wrong. */
async function uploadPicture(f: File): Promise<{ url: string } | { message: string }> {
  if (!PICTURES.split(",").includes(f.type)) return { message: "Choose a PNG, JPEG or WebP picture." };
  if (f.size > 5 << 20) return { message: "Pictures can be up to 5 MB. Choose a smaller one." };
  try {
    const res = await fetch("/api/admin/blog/images", { method: "POST", body: f, headers: { "Content-Type": "application/octet-stream" } });
    const data = (await res.json().catch(() => null)) as { url?: string; error?: { message?: string } } | null;
    if (res.ok && data?.url) return { url: data.url };
    return { message: data?.error?.message ?? "The picture didn't upload. Try again." };
  } catch {
    return { message: "The picture didn't upload. Check your connection and try again." };
  }
}

const field = "w-full rounded-lg bg-hover-soft px-2.5 text-[16px] text-ink outline-none transition-colors duration-150 placeholder:text-ghost focus:bg-hover sm:text-[13px]";
const label = "mb-1.5 block text-[12px] text-muted";

/**
 * Write or change one post. The form is on the left and the post as readers
 * will see it is on the right, updating as you type. Nothing reaches the blog
 * until you publish.
 */
export function PostEditor({ post, author, role }: { post: StoredPost | null; author: string; role: string }) {
  const router = useRouter();
  const [d, setD] = useState<PostDraft>(() =>
    post
      ? { slug: post.slug, title: post.title, summary: post.summary, topic: post.topic, author: post.author, role: post.role, cover: post.cover, body: post.body, date: post.date, published: post.published }
      : { slug: "", title: "", summary: "", topic: "Product", author, role, cover: "", body: "", date: today(), published: false },
  );
  // A new post's address follows its title until you type one yourself.
  const [ownSlug, setOwnSlug] = useState(post !== null);
  const [saved, setSaved] = useState(post);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, start] = useTransition();
  const file = useRef<HTMLInputElement>(null);
  const coverFile = useRef<HTMLInputElement>(null);
  const pictureFile = useRef<HTMLInputElement>(null);
  const bodyBox = useRef<HTMLTextAreaElement>(null);
  // Which picture is on its way up, so only that button waits.
  const [uploading, setUploading] = useState<"cover" | "picture" | null>(null);

  const set = <K extends keyof PostDraft>(k: K, v: PostDraft[K]) => setD((cur) => ({ ...cur, [k]: v, ...(k === "title" && !ownSlug ? { slug: slugify(String(v)).slice(0, 80) } : {}) }));
  const dirty = !saved || (Object.keys(d) as (keyof PostDraft)[]).some((k) => d[k] !== saved[k]);
  const preview = useMemo(() => renderBody(d.body), [d.body]);

  const save = (published: boolean) => {
    setError("");
    start(async () => {
      const res = await savePost(saved?.id ?? null, { ...d, published });
      if (!res.ok) {
        setError(res.message);
        return;
      }
      const p = res.value;
      setSaved(p);
      setD({ slug: p.slug, title: p.title, summary: p.summary, topic: p.topic, author: p.author, role: p.role, cover: p.cover, body: p.body, date: p.date, published: p.published });
      setOwnSlug(true);
      toast.success(p.published ? (saved?.published ? "Saved. The post is updated on the blog." : "Published. The post is on the blog.") : saved?.published ? "Unpublished. The post is a draft again." : "Draft saved.");
      if (!saved) router.replace(`/admin/blog/${p.id}`);
    });
  };

  const remove = () => {
    if (!saved) return;
    start(async () => {
      const res = await deletePost(saved.id);
      if (!res.ok) {
        setConfirming(false);
        setError(res.message);
        return;
      }
      toast.success("Post deleted.");
      router.replace("/admin/blog");
      router.refresh();
    });
  };

  const bringIn = async (f?: File) => {
    if (!f) return;
    if (f.size > 500_000) {
      setError("That file is too big to be a post. Choose a Markdown file under 500 KB.");
      return;
    }
    const got = readPostFile(await f.text());
    const title = got.title ?? d.title;
    setD((cur) => ({ ...cur, ...got, slug: ownSlug ? cur.slug : slugify(title || f.name.replace(/\.[^.]+$/, "")).slice(0, 80) }));
    setError("");
    toast.success(`Brought in ${f.name}. Check it, then save.`);
  };

  const addCover = async (f?: File) => {
    if (!f) return;
    setError("");
    setUploading("cover");
    const res = await uploadPicture(f);
    setUploading(null);
    if ("message" in res) return setError(res.message);
    set("cover", res.url);
  };

  /** Uploads a picture and puts it in the post where the cursor is, on a line of its own. */
  const addPicture = async (f?: File) => {
    if (!f) return;
    const box = bodyBox.current;
    const at = box ? box.selectionStart : d.body.length;
    setError("");
    setUploading("picture");
    const res = await uploadPicture(f);
    setUploading(null);
    if ("message" in res) return setError(res.message);
    const before = d.body.slice(0, at).replace(/\n*$/, "");
    const after = d.body.slice(at).replace(/^\n*/, "");
    const lead = before ? `${before}\n\n![` : "![";
    set("body", `${lead}](${res.url})${after ? `\n\n${after}` : ""}`);
    // Leave the cursor where the picture's description goes.
    requestAnimationFrame(() => {
      box?.focus();
      box?.setSelectionRange(lead.length, lead.length);
    });
  };

  return (
    <main className={cn(SITE_COLUMN, "flex-1 pb-24 pt-8")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/blog" className="-ml-2.5 inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-[13px] text-muted outline-none transition-colors duration-150 hover:bg-hover hover:text-ink focus-visible:bg-hover">
          <ArrowRight size={14} className="rotate-180" />
          All posts
        </Link>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1.5 text-[12px] text-muted" aria-live="polite">
            {busy ? "Saving…" : !saved ? "Not saved yet" : dirty ? "Unsaved changes" : saved.published ? "Published" : "Draft"}
          </span>
          {saved?.published && !dirty && (
            <Button asChild variant="ghost" size="md">
              <a href={`/blog/${saved.slug}`} target="_blank" rel="noopener noreferrer">
                View post
                <ArrowUpRight size={13} />
              </a>
            </Button>
          )}
          {d.published ? (
            <>
              <Button variant="soft" size="md" disabled={busy} onClick={() => save(false)} className="active:scale-[0.96]">
                Unpublish
              </Button>
              <Button variant="accent" size="md" disabled={busy || !dirty} onClick={() => save(true)} className="active:scale-[0.96]">
                Save changes
              </Button>
            </>
          ) : (
            <>
              <Button variant="soft" size="md" disabled={busy || !dirty} onClick={() => save(false)} className="active:scale-[0.96]">
                Save draft
              </Button>
              <Button variant="accent" size="md" disabled={busy} onClick={() => save(true)} className="active:scale-[0.96]">
                Publish
              </Button>
            </>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-lg bg-accent-soft px-3 py-2 text-[13px] text-accent-ink">
          {error}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <form className="flex min-w-0 flex-col gap-4" onSubmit={(e) => e.preventDefault()}>
          <div>
            <label htmlFor="post-title" className={label}>
              Title
            </label>
            <input id="post-title" value={d.title} onChange={(e) => set("title", e.target.value)} maxLength={160} placeholder="What the post is about" className={cn(field, "h-10 font-medium")} />
          </div>
          <div>
            <label htmlFor="post-slug" className={label}>
              Address
            </label>
            <div className={cn(field, "flex h-9 items-center focus-within:bg-hover")}>
              <span className="shrink-0 text-muted">/blog/</span>
              <input
                id="post-slug"
                value={d.slug}
                onChange={(e) => {
                  setOwnSlug(true);
                  set("slug", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"));
                }}
                maxLength={80}
                placeholder="my-first-post"
                spellCheck={false}
                autoCapitalize="none"
                className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-ghost"
              />
            </div>
            {saved?.published && d.slug !== saved.slug && <p className="mt-1.5 text-[12px] text-muted">Links to the old address will stop working once you save.</p>}
          </div>
          <div>
            <label htmlFor="post-summary" className={label}>
              Summary
            </label>
            <TextareaAutosize id="post-summary" value={d.summary} onChange={(e) => set("summary", e.target.value)} maxLength={300} minRows={2} placeholder="One or two sentences, shown on cards and when the post is shared" className={cn(field, "resize-none py-2 leading-relaxed")} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="post-topic" className={label}>
                Topic
              </label>
              <input id="post-topic" value={d.topic} onChange={(e) => set("topic", e.target.value)} maxLength={40} placeholder="Product" className={cn(field, "h-9")} />
            </div>
            <div>
              <label htmlFor="post-date" className={label}>
                Date
              </label>
              <input id="post-date" type="date" value={d.date} onChange={(e) => set("date", e.target.value)} className={cn(field, "h-9 tabular-nums")} />
            </div>
            <div>
              <label htmlFor="post-author" className={label}>
                Author
              </label>
              <input id="post-author" value={d.author} onChange={(e) => set("author", e.target.value)} maxLength={80} className={cn(field, "h-9")} />
            </div>
            <div>
              <label htmlFor="post-role" className={label}>
                Author’s role
              </label>
              <input id="post-role" value={d.role} onChange={(e) => set("role", e.target.value)} maxLength={80} className={cn(field, "h-9")} />
            </div>
          </div>
          <div>
            <span id="post-cover-label" className={label}>
              Cover picture (optional)
            </span>
            <div role="group" aria-labelledby="post-cover-label" className="flex items-center gap-3">
              {d.cover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={d.cover} alt="The cover you chose" className="aspect-[16/9] h-[54px] shrink-0 rounded-[6px] object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10" />
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                <Button variant="soft" size="md" disabled={uploading !== null} onClick={() => coverFile.current?.click()} className="active:scale-[0.96]">
                  <Upload size={13} />
                  {uploading === "cover" ? "Uploading…" : d.cover ? "Replace picture" : "Upload a picture"}
                </Button>
                {d.cover && (
                  <Button variant="quiet" size="md" disabled={uploading !== null} onClick={() => set("cover", "")}>
                    Remove
                  </Button>
                )}
              </div>
              <input
                ref={coverFile}
                type="file"
                accept={PICTURES}
                hidden
                onChange={(e) => {
                  void addCover(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
            <p className="mt-1.5 text-pretty text-[12px] leading-relaxed text-muted">
              {d.cover ? "Remove it and a cover is drawn for you." : "PNG, JPEG or WebP, up to 5 MB. Wide pictures fit best. Leave it empty and a cover is drawn for you."}
            </p>
          </div>
          <div>
            <div className="mb-1.5 flex items-end justify-between gap-3">
              <label htmlFor="post-body" className="text-[12px] text-muted">
                Post
              </label>
              <span className="flex flex-wrap items-center justify-end gap-1">
                <Button variant="quiet" size="sm" disabled={uploading !== null} onClick={() => pictureFile.current?.click()}>
                  <ImageIcon size={12} />
                  {uploading === "picture" ? "Uploading…" : "Add a picture"}
                </Button>
                <Button variant="quiet" size="sm" onClick={() => file.current?.click()}>
                  <Upload size={12} />
                  Bring in a Markdown file
                </Button>
              </span>
              <input
                ref={pictureFile}
                type="file"
                accept={PICTURES}
                hidden
                onChange={(e) => {
                  void addPicture(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <input
                ref={file}
                type="file"
                accept=".md,.markdown,.txt,text/markdown,text/plain"
                hidden
                onChange={(e) => {
                  void bringIn(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
            <TextareaAutosize
              id="post-body"
              ref={bodyBox}
              value={d.body}
              onChange={(e) => set("body", e.target.value)}
              minRows={16}
              placeholder={"Write the post here.\n\n## A section heading\n\nParagraphs, **bold**, *italic*, [links](https://example.com) and lists:\n\n- one\n- two"}
              className={cn(field, "resize-none py-2.5 leading-[1.6]")}
            />
            <p className="mt-1.5 text-pretty text-[12px] leading-relaxed text-muted">
              Start a line with ## for a section heading. Use **bold**, *italic*, [a link](https://…), and lines starting with - or 1. for lists. A picture you add shows as ![ ](…); write what it shows between the square brackets, for people who can’t see it.
            </p>
          </div>
          {saved && (
            <Button variant="quiet" size="sm" className="self-start" disabled={busy} onClick={() => setConfirming(true)}>
              <Trash size={12} />
              Delete this post
            </Button>
          )}
        </form>

        {/* The post as it will read. */}
        <section aria-label="Preview" className="min-w-0 lg:sticky lg:top-6 lg:max-h-[calc(100svh-48px)] lg:self-start lg:overflow-y-auto">
          <p className="mb-3 text-[12px] text-muted">Preview</p>
          <PostCover post={{ slug: d.slug || "new-post", topic: d.topic || "Product", cover: /^(https:\/\/|\/)/.test(d.cover) ? d.cover : undefined }} large />
          <h2 className={cn(headline, "mt-6 text-balance text-[28px] leading-[1.12]")}>{d.title || "Your title"}</h2>
          <span className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
            <Byline post={{ author: d.author || undefined, date: d.date }} />
            <span aria-hidden>·</span>
            <span>{readMinutes(d.body)} min read</span>
          </span>
          {d.summary && <p className="mt-6 text-pretty text-[17px] leading-[1.45] text-ink">{d.summary}</p>}
          {/* Our own Markdown turned into HTML; anything typed as HTML is shown as text. */}
          <article className={cn(articleClass, "mt-5 text-[15px]")} dangerouslySetInnerHTML={{ __html: preview.html }} />
        </section>
      </div>

      <Modal open={confirming} onOpenChange={setConfirming} title="Delete this post?" description={saved?.published ? "It comes off the blog straight away, and its link stops working. This can't be undone." : "The draft is removed for good. This can't be undone."}>
        <div className="flex justify-end gap-1.5">
          <Button variant="soft" size="md" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button variant="accent" size="md" disabled={busy} onClick={remove} className="active:scale-[0.96]">
            {busy ? "Deleting…" : "Delete post"}
          </Button>
        </div>
      </Modal>
    </main>
  );
}

"use server";

import type { StoredPost } from "@/lib/blog-post";
import { backend, BackendError } from "@/lib/server/backend";
import { sessionToken } from "@/lib/server/session";

/*
  What the admin pages can change. Each one runs on the server with the
  signed-in person's session, and the API refuses anyone who isn't a site
  admin, so calling these from outside the admin pages gets nowhere.
*/

export type PostDraft = Pick<StoredPost, "slug" | "title" | "summary" | "topic" | "author" | "role" | "cover" | "body" | "date" | "published">;
type Result<T> = { ok: true; value: T } | { ok: false; message: string };

const failed = (err: unknown): { ok: false; message: string } => ({
  ok: false,
  message: err instanceof BackendError && err.status < 500 ? err.message : "That didn't save. Check your connection and try again.",
});

const ID = /^[0-9a-fA-F-]{36}$/;

/** Saves a post: a new one when there's no id. */
export async function savePost(id: string | null, draft: PostDraft): Promise<Result<StoredPost>> {
  if (id !== null && !ID.test(id)) return { ok: false, message: "That post doesn't exist." };
  try {
    const session = await sessionToken();
    const value = await backend<StoredPost>(id ? `/v1/admin/blog/posts/${id}` : "/v1/admin/blog/posts", { method: id ? "PUT" : "POST", body: draft, session });
    return { ok: true, value };
  } catch (err) {
    return failed(err);
  }
}

export async function deletePost(id: string): Promise<Result<null>> {
  if (!ID.test(id)) return { ok: false, message: "That post doesn't exist." };
  try {
    const res = await backend<null>(`/v1/admin/blog/posts/${id}`, { method: "DELETE", session: await sessionToken() });
    return { ok: true, value: res };
  } catch (err) {
    return failed(err);
  }
}

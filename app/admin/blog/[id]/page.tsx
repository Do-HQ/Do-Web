import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PostEditor } from "@/components/admin/post-editor";
import type { StoredPost } from "@/lib/blog-post";
import { requireSiteAdmin } from "@/lib/server/admin";
import { backend, BackendError } from "@/lib/server/backend";

export const metadata: Metadata = { title: "Edit post" };

export default async function EditPostPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSiteAdmin();
  const { id } = await params;
  if (!/^[0-9a-fA-F-]{36}$/.test(id)) notFound();
  const post = await backend<StoredPost>(`/v1/admin/blog/posts/${id}`, { session }).catch((err) => {
    if (err instanceof BackendError && err.status === 404) notFound();
    throw err;
  });
  return <PostEditor key={post.id} post={post} author="" role="" />;
}

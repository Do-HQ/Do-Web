import type { Metadata } from "next";
import { PostEditor } from "@/components/admin/post-editor";
import { requireSiteAdmin } from "@/lib/server/admin";
import { backend } from "@/lib/server/backend";

export const metadata: Metadata = { title: "New post" };

export default async function NewPostPage() {
  const session = await requireSiteAdmin();
  // Start the byline from the person writing.
  const me = await backend<{ user: { name?: string; title?: string } }>("/v1/auth/me", { session }).catch(() => null);
  return <PostEditor post={null} author={me?.user.name ?? ""} role={me?.user.title ?? ""} />;
}

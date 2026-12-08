import { redirect } from "next/navigation";

// The blog is the only thing to manage so far.
export default function AdminPage() {
  redirect("/admin/blog");
}

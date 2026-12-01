import type { Metadata } from "next";
import { NotFoundScreen } from "@/components/system/not-found-screen";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

/** Any address that doesn't exist, and any project or task you can't open. */
export default function NotFound() {
  return <NotFoundScreen />;
}

import type { Metadata } from "next";
import { DirectorySync } from "@/lib/directory";
import { MobileTopBar, Sidebar } from "@/components/shell/sidebar";
import { LiveSync } from "@/components/shell/live-sync";

// The workspace is private: keep it out of search results.
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-bg md:flex-row">
      <LiveSync />
      <DirectorySync />
      <Sidebar />
      <MobileTopBar />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

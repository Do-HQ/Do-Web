"use client";

import { usePathname } from "next/navigation";
import { useLiveUpdates } from "@/hooks/api/use-live";

/** One live-update stream for the whole app; on a project page it also covers that project. */
export function LiveSync() {
  const path = usePathname();
  const project = /^\/p\/([0-9a-fA-F-]{36})/.exec(path)?.[1];
  useLiveUpdates(project);
  return null;
}

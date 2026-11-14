"use client";

import { useSyncExternalStore } from "react";

/** Live media query. Server render assumes desktop (`ssrMatch`). */
export function useMedia(query: string, ssrMatch = true) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => ssrMatch,
  );
}

/** Wide enough for side-by-side panes (list + detail, page + chat). */
export const useIsWide = () => useMedia("(min-width: 1024px)");
/** Phones. */
export const useIsPhone = () => useMedia("(max-width: 639px)", false);

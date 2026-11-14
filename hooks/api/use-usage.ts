"use client";

import { useQuery } from "@tanstack/react-query";
import { usageService } from "@/services";
import { qk } from "@/lib/query-client";

/** This month's usage. Refreshes every minute while the page is open. */
export function useUsage() {
  // Refetched when agents finish work (a live event), not on a timer.
  return useQuery({ queryKey: qk.usage, queryFn: usageService.get, staleTime: 5 * 60_000 });
}

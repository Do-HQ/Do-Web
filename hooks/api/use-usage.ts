"use client";

import { useQuery } from "@tanstack/react-query";
import { usageService } from "@/services";
import { qk } from "@/lib/query-client";

/** This month's usage. Refreshes every minute while the page is open. */
export function useUsage() {
  return useQuery({ queryKey: qk.usage, queryFn: usageService.get, staleTime: 30_000, refetchInterval: 60_000 });
}

"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { inboxService } from "@/services";
import { qk } from "@/lib/query-client";
import type { ApiNotification, InboxPatch } from "@/lib/api/types";

type Inbox = { items: ApiNotification[]; unread: number };

/** Your inbox. Refetched when a live event says it changed, not on a timer. */
export function useInbox() {
  return useQuery({ queryKey: qk.inbox, queryFn: inboxService.list, staleTime: 5 * 60_000 });
}

export function useUnreadCount() {
  return useInbox().data?.unread ?? 0;
}

/** Mark read or unread, or archive. Shown at once; put back if the server says no. */
export function useUpdateInbox() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: inboxService.update,
    onMutate: async (p: InboxPatch) => {
      await qc.cancelQueries({ queryKey: qk.inbox });
      const before = qc.getQueryData<Inbox>(qk.inbox);
      qc.setQueryData<Inbox>(qk.inbox, (old) => {
        if (!old) return old;
        const hit = (n: ApiNotification) => p.all || p.ids?.includes(n.id);
        let items = old.items.map((n) => (hit(n) && p.read !== undefined ? { ...n, readAt: p.read ? (n.readAt ?? new Date().toISOString()) : null } : n));
        if (p.archived) items = items.filter((n) => !hit(n));
        return { items, unread: items.filter((n) => !n.readAt).length };
      });
      return { before };
    },
    onError: (e: Error, _p, ctx) => {
      if (ctx?.before) qc.setQueryData(qk.inbox, ctx.before);
      toast.error(e.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: qk.inbox }),
  });
}

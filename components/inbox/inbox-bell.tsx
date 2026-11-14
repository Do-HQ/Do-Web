"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Bell } from "@/components/ui/icons";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useInbox, useUpdateInbox } from "@/hooks/api/use-inbox";
import type { ApiNotification } from "@/lib/api/types";
import { cn } from "@/lib/utils";
import { VERB, href, when } from "./inbox-view";

/** The bell: unread count, and the latest notifications in a popup. "View all" opens the full inbox. */
export function InboxBell({ className, align = "start" }: { className?: string; align?: "start" | "end" }) {
  const { data, isPending } = useInbox();
  const update = useUpdateInbox();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const unread = data?.unread ?? 0;
  const items = (data?.items ?? []).slice(0, 8);

  const go = (n: ApiNotification) => {
    if (!n.readAt) update.mutate({ ids: [n.id], read: true });
    setOpen(false);
    router.push(href(n));
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          className={cn("relative inline-flex size-9 shrink-0 items-center justify-center rounded-[8px] text-muted transition-colors hover:bg-hover hover:text-ink", className)}
        >
          <Bell size={17} />
          <AnimatePresence>
            {unread > 0 && (
              <motion.span
                key="badge"
                initial={{ scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.4, opacity: 0 }}
                className="absolute right-1 top-1 inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-semibold tabular-nums leading-none text-white"
              >
                {unread > 9 ? "9+" : unread}
              </motion.span>
            )}
          </AnimatePresence>
        </button>
      </PopoverTrigger>
      <PopoverContent align={align} className="flex w-[min(380px,calc(100vw-24px))] flex-col p-0">
        <div className="flex items-center gap-2 px-3.5 pb-1 pt-3">
          <span className="flex-1 font-semibold">Notifications</span>
          {unread > 0 && (
            <button type="button" onClick={() => update.mutate({ all: true, read: true })} className="rounded-md px-1.5 py-0.5 text-[12px] text-muted transition-colors hover:bg-hover hover:text-ink">
              Mark all read
            </button>
          )}
        </div>
        <div className="flex max-h-[min(420px,60svh)] flex-col overflow-y-auto overscroll-contain p-1.5">
          {isPending ? (
            <p className="px-2 py-6 text-center text-faint">Loading…</p>
          ) : items.length === 0 ? (
            <p className="px-2 py-6 text-center text-faint">Nothing yet. When someone assigns you a task or @mentions you, it shows up here.</p>
          ) : (
            items.map((n) => {
              const unreadItem = !n.readAt;
              const name = n.actor.name || "Someone";
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => go(n)}
                  className="flex w-full items-start gap-2.5 rounded-[9px] px-2 py-2 text-left transition-colors hover:bg-float-item"
                >
                  <span className="mt-px inline-flex size-6 shrink-0 items-center justify-center">
                    {n.actor.kind === "agent" ? (
                      <AgentMark size={20} agent={{ id: n.actor.id, name: n.actor.name }} />
                    ) : (
                      <PersonAvatar user={{ id: n.actor.id, name, avatarVersion: n.actor.avatarVersion }} size={22} />
                    )}
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className={cn("line-clamp-2 text-[13px]", unreadItem ? "text-ink" : "text-muted")}>
                      <span className={unreadItem ? "font-semibold" : "font-medium"}>{name}</span> {VERB[n.kind]} {n.taskKey ? `${n.taskKey} ${n.task ?? ""}` : n.project}
                    </span>
                    {n.snippet && <span className="line-clamp-1 text-[12px] text-faint">{n.snippet}</span>}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 pt-0.5">
                    <span className="tabular-nums text-[11px] text-ghost">{when(n.createdAt)}</span>
                    {unreadItem && <span aria-label="Unread" className="size-1.5 rounded-full bg-accent" />}
                  </span>
                </button>
              );
            })
          )}
        </div>
        <Link
          href="/inbox"
          onClick={() => setOpen(false)}
          className="mx-1.5 mb-1.5 flex h-9 items-center justify-center rounded-[9px] text-[13px] font-medium text-ink-2 transition-colors hover:bg-float-item hover:text-ink"
        >
          View all notifications
        </Link>
      </PopoverContent>
    </Popover>
  );
}

"use client";

import { useDeferredValue, useState } from "react";
import { formatDistanceToNowStrict, parseISO } from "date-fns";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { FileText, MagnifyingGlass } from "@/components/ui/icons";
import { useNotionPages } from "@/hooks/api/use-integrations";
import type { NotionPage } from "@/services";
import { cn } from "@/lib/utils";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Empty } from "@/components/ui/empty";

/**
 * Search the pages the team shared with Squircle in Notion and pick one:
 * to bring it into a project, or to save work under it.
 */
export function NotionPicker({
  open,
  onOpenChange,
  title,
  description,
  onPick,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description: string;
  /** Resolves when the work with the page is done; the picker closes then. */
  onPick: (p: NotionPage) => Promise<unknown>;
}) {
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim());
  const { data, isPending, isError, error, isFetching } = useNotionPages(query, open);
  const [busy, setBusy] = useState<string | null>(null);

  const pick = async (p: NotionPage) => {
    setBusy(p.id);
    try {
      await onPick(p);
      onOpenChange(false);
    } catch {
      // onPick shows its own message.
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={title} description={description}>
      <div className="flex flex-col gap-3 pt-3">
        <label className="flex h-9 items-center gap-2 rounded-[9px] bg-hover-soft px-3 focus-within:bg-hover">
          <MagnifyingGlass size={14} className="text-faint" />
          <span className="sr-only">Search Notion</span>
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by page title"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ghost sm:text-[13px]"
          />
        </label>
        <div className={cn("-mx-2 flex max-h-[min(380px,50svh)] flex-col overflow-y-auto transition-opacity", isFetching && !isPending && "opacity-70")}>
          {isPending ? (
            <SkeletonRows count={5} lead="icon" label="Loading Notion pages" className="px-2" />
          ) : isError ? (
            <p className="px-2 py-6 text-center text-muted">{(error as Error).message}</p>
          ) : !data?.length ? (
            <Empty icon={FileText} title={query ? `No shared pages called “${query}”` : "No pages shared yet"} size="inline">
              Share a page from its ••• menu in Notion, under Connections.
            </Empty>
          ) : (
            data.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={!!busy}
                onClick={() => void pick(p)}
                className="flex min-h-11 items-center gap-3 rounded-[10px] px-2 py-1.5 text-left transition-colors hover:bg-hover-soft disabled:opacity-60"
              >
                <span className="w-5 shrink-0 text-center">{p.icon || "📄"}</span>
                <span className="min-w-0 flex-1 truncate">{p.title}</span>
                <span className="shrink-0 text-[12px] text-faint">
                  {busy === p.id ? "Working…" : p.edited ? `Edited ${formatDistanceToNowStrict(parseISO(p.edited))} ago` : ""}
                </span>
              </button>
            ))
          )}
        </div>
        <div className="flex justify-end">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
        </div>
      </div>
    </Modal>
  );
}

"use client";

import { useDeferredValue, useState } from "react";
import { format, parseISO } from "date-fns";
import { toast } from "sonner";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { File, MagnifyingGlass } from "@/components/ui/icons";
import { useDriveFiles } from "@/hooks/api/use-integrations";
import { integrationService, type ApiFile, type DriveFile } from "@/services";
import { cn } from "@/lib/utils";
import { SkeletonRows } from "@/components/ui/skeleton";
import { Empty } from "@/components/ui/empty";

const kind = (mime: string) =>
  mime.includes("document") ? "Doc" : mime.includes("spreadsheet") ? "Sheet" : mime.includes("presentation") ? "Slides" : mime.startsWith("image/") ? "Image" : mime === "application/pdf" ? "PDF" : "File";

/** Search the connected Google Drive and copy one file into a Files block. */
export function DrivePicker({ open, onOpenChange, blockId, onAdded }: { open: boolean; onOpenChange: (o: boolean) => void; blockId: string; onAdded: (f: ApiFile) => void }) {
  const [q, setQ] = useState("");
  const query = useDeferredValue(q.trim());
  const { data, isPending, isError, error, isFetching } = useDriveFiles(query, open);
  const [adding, setAdding] = useState<string | null>(null);

  const add = async (f: DriveFile) => {
    setAdding(f.id);
    try {
      const saved = await integrationService.importDrive(blockId, f.id);
      onAdded(saved);
      toast.success(`Added ${saved.name}`);
      onOpenChange(false);
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setAdding(null);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Add from Google Drive" description="Squircle copies the file into this project. Docs, Sheets and Slides come in as PDF or CSV.">
      <div className="flex flex-col gap-3 pt-3">
        <label className="flex h-9 items-center gap-2 rounded-[9px] bg-hover-soft px-3 focus-within:bg-hover">
          <MagnifyingGlass size={14} className="text-faint" />
          <span className="sr-only">Search Drive</span>
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by file name"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-ghost sm:text-[13px]"
          />
        </label>
        <div className={cn("-mx-2 flex max-h-[min(380px,50svh)] flex-col overflow-y-auto transition-opacity", isFetching && !isPending && "opacity-70")}>
          {isPending ? (
            <SkeletonRows count={5} lead="icon" label="Loading Drive files" className="px-2" />
          ) : isError ? (
            <p className="px-2 py-6 text-center text-muted">{(error as Error).message}</p>
          ) : !data?.length ? (
            <Empty icon={File} title={query ? `No files called “${query}”` : "Nothing in this Drive yet"} size="inline">
              {query ? "Try another name." : "Files you add to Google Drive show up here."}
            </Empty>
          ) : (
            data.map((f) => (
              <button
                key={f.id}
                type="button"
                disabled={!!adding}
                onClick={() => void add(f)}
                className="flex min-h-11 items-center gap-3 rounded-[10px] px-2 py-1.5 text-left transition-colors hover:bg-hover-soft disabled:opacity-60"
              >
                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                <span className="shrink-0 text-[12px] text-faint">{adding === f.id ? "Adding…" : `${kind(f.mimeType)} · ${format(parseISO(f.modifiedTime), "MMM d")}`}</span>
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

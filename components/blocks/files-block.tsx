"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { format, isToday } from "date-fns";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import {
  CaretLeft,
  CaretRight,
  DownloadSimple,
  MagnifyingGlassMinus,
  MagnifyingGlassPlus,
  Plus,
  Trash,
  X,
} from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Viewer } from "@/components/ui/dialog";
import { Tip } from "@/components/ui/tooltip";
import { useAddUploaded, useFiles, useRemoveFile } from "@/hooks/api/use-files";
import { useConnected } from "@/hooks/api/use-integrations";
import { DrivePicker } from "@/components/integrations/drive-picker";
import { NotionPicker } from "@/components/integrations/notion-picker";
import { BrandLogo } from "@/components/integrations/brand-logos";
import { fileService, fileUrl, integrationService, type ApiFile } from "@/services";
import type { Block } from "@/lib/types";
import { rise, springSoft } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { PdfPages, type PdfInfo } from "./pdf-pages";
import { Skeleton } from "@/components/ui/skeleton";

type Kind = "image" | "pdf" | "video" | "audio" | "text" | "csv" | "doc" | "design" | "other";

export type FileItem = {
  id: string;
  ext: string;
  kind: Kind;
  name: string;
  by: string;
  when: string;
  size?: string;
  url?: string;
  api?: ApiFile;
};

const TINT: Record<Kind, [string, string]> = {
  pdf: ["#FCE8E6", "#A23B2C"],
  image: ["#E1F2E8", "#17663A"],
  video: ["#FBEAF3", "#9A2F70"],
  audio: ["#FDF1DC", "#8A5A06"],
  doc: ["#E3EDFB", "#1F56B0"],
  text: ["#EEF0F2", "#45505C"],
  csv: ["#E1F2E8", "#17663A"],
  design: ["#EDE7FB", "#5F37B0"],
  other: ["#F1F1F0", "#4A4A4A"],
};

/** What a file is, from the type the server decided (from its bytes) and its name. */
function kindOf(mime: string, name: string): Kind {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (mime.startsWith("image/")) return "image";
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime === "text/csv") return "csv";
  if (mime === "text/plain") return "text";
  if (["doc", "docx", "pages", "rtf", "odt"].includes(ext)) return "doc";
  if (["fig", "sketch", "xd"].includes(ext)) return "design";
  return "other";
}

const bytes = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const MAX = 25 << 20;

function toItem(f: ApiFile): FileItem {
  const ext = f.name.includes(".") ? f.name.split(".").pop()! : "file";
  const created = new Date(f.createdAt);
  return {
    id: f.id,
    ext: ext.toUpperCase().slice(0, 4),
    kind: kindOf(f.mime, f.name),
    name: f.name,
    by: f.addedBy.name ?? "Someone",
    when: isToday(created) ? "today" : format(created, "MMM d"),
    size: bytes(f.size),
    url: fileUrl(f.id),
    api: f,
  };
}

type Uploading = { key: string; name: string; progress: number };

/** Files people drop or pick, stored on the server and shared with everyone on the project. */
export function FilesBlock({ block }: { block: Block }) {
  const { data, isPending, isError } = useFiles(block.id);
  const added = useAddUploaded(block.id);
  const removeFile = useRemoveFile(block.id);
  const files = (data ?? []).map(toItem);
  const [uploading, setUploading] = useState<Uploading[]>([]);
  const [index, setIndex] = useState<number | null>(null);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const drive = useConnected("google");
  const notion = useConnected("notion");
  const [picking, setPicking] = useState(false);
  const [notionOpen, setNotionOpen] = useState(false);

  const add = async (list: FileList | null) => {
    if (!list?.length) return;
    const all = Array.from(list);
    const tooBig = all.filter((f) => f.size > MAX);
    if (tooBig.length) toast.error(tooBig.length === 1 ? `${tooBig[0]!.name} is over 25 MB` : `${tooBig.length} files are over 25 MB`);
    const ok = all.filter((f) => f.size <= MAX);
    let done = 0;
    await Promise.all(
      ok.map(async (f) => {
        const key = `${f.name}-${f.lastModified}-${Math.random()}`;
        setUploading((u) => [...u, { key, name: f.name, progress: 0 }]);
        try {
          const saved = await fileService.upload(block.id, f, (p) => setUploading((u) => u.map((x) => (x.key === key ? { ...x, progress: p } : x))));
          added(saved);
          done++;
        } catch (err) {
          toast.error(`${f.name}: ${(err as Error).message}`);
        } finally {
          setUploading((u) => u.filter((x) => x.key !== key));
        }
      }),
    );
    if (done) toast.success(done === 1 ? `Added ${ok[0]!.name}` : `Added ${done} files`);
  };

  const remove = (id: string) => {
    const f = files.find((x) => x.id === id);
    if (f?.api) removeFile.mutate(f.api);
  };

  return (
    <>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void add(e.dataTransfer.files);
        }}
        className="grid grid-cols-2 gap-3 rounded-2xl transition-colors sm:grid-cols-4"
        style={{ background: over ? "var(--hover-soft)" : undefined }}
      >
        <AnimatePresence initial={false}>
          {files.map((f, i) => (
            <motion.button
              key={f.id}
              type="button"
              layout
              variants={rise}
              initial="hidden"
              animate="show"
              exit="exit"
              whileHover={{ y: -2 }}
              onClick={() => setIndex(i)}
              className="flex min-w-0 flex-col gap-2 rounded-xl p-1.5 text-left transition-colors hover:bg-hover-soft"
            >
              <Thumb file={f} className="h-[92px]" />
              <span className="truncate font-medium">{f.name}</span>
              <span className="-mt-1.5 truncate text-[12px] text-muted">
                {f.by} · {f.when}
              </span>
            </motion.button>
          ))}
          {isPending &&
            !isError &&
            [0, 1].map((i) => (
              <div key={`sk-${i}`} aria-hidden className="flex min-w-0 flex-col gap-2 p-1.5" style={{ opacity: 1 - i * 0.35 }}>
                <Skeleton className="h-[92px] w-full rounded-[10px]" />
                <Skeleton className="h-3 w-3/4" />
                <Skeleton className="h-2.5 w-1/2" />
              </div>
            ))}
          {uploading.map((u) => (
            <motion.div key={u.key} layout variants={rise} initial="hidden" animate="show" exit="exit" className="flex min-w-0 flex-col gap-2 p-1.5">
              <span className="relative flex h-[92px] w-full items-end overflow-hidden rounded-[10px] bg-hover-soft p-2.5">
                <span className="h-1 w-full overflow-hidden rounded-full bg-track">
                  <motion.span className="block h-full rounded-full bg-accent" animate={{ width: `${Math.max(4, u.progress * 100)}%` }} transition={{ duration: 0.2 }} />
                </span>
              </span>
              <span className="truncate font-medium">{u.name}</span>
              <span className="-mt-1.5 tabular-nums text-[12px] text-muted">Uploading {Math.round(u.progress * 100)}%</span>
            </motion.div>
          ))}
        </AnimatePresence>
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={!/^[0-9a-fA-F-]{36}$/.test(block.id)}
          className="flex h-[92px] flex-col items-center justify-center gap-1 rounded-xl text-[12px] text-faint transition-colors hover:bg-hover-soft hover:text-ink-2 disabled:opacity-50"
        >
          <Plus size={16} />
          {isError ? "Couldn't load files" : "Add or drop files"}
        </button>
        <input
          ref={input}
          type="file"
          multiple
          hidden
          onChange={(e) => {
            void add(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      {(drive || notion) && /^[0-9a-fA-F-]{36}$/.test(block.id) && (
        <div className="mt-2 flex flex-wrap gap-1">
          {drive && (
            <>
              <Button variant="ghost" size="sm" className="gap-2" onClick={() => setPicking(true)}>
                <BrandLogo brand="googleDrive" size={14} />
                Add from Google Drive
              </Button>
              <DrivePicker open={picking} onOpenChange={setPicking} blockId={block.id} onAdded={added} />
            </>
          )}
          {notion && (
            <>
              <Button variant="ghost" size="sm" className="gap-2" onClick={() => setNotionOpen(true)}>
                <BrandLogo brand="notion" size={14} />
                Add from Notion
              </Button>
              <NotionPicker
                open={notionOpen}
                onOpenChange={setNotionOpen}
                title="Add from Notion"
                description="Squircle copies the page into this project as a document, so agents can use it."
                onPick={async (p) => {
                  try {
                    const f = await integrationService.importNotion(block.id, p.id);
                    added(f);
                    toast.success(`Added ${f.name}`);
                  } catch (err) {
                    toast.error((err as Error).message);
                    throw err;
                  }
                }}
              />
            </>
          )}
        </div>
      )}

      <FileViewer
        files={files}
        index={index}
        onIndex={setIndex}
        onRemove={(id) => {
          remove(id);
          setIndex((i) => (i === null || files.length <= 1 ? null : Math.min(i, files.length - 2)));
        }}
      />
    </>
  );
}

function Thumb({ file, className }: { file: FileItem; className?: string }) {
  const [bg, fg] = TINT[file.kind];
  if (file.kind === "image" && file.url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={file.url} alt="" className={cn("w-full rounded-[10px] object-cover", className)} />;
  }
  return (
    <span className={cn("relative flex w-full items-end overflow-hidden rounded-[10px] p-2.5 tabular-nums text-[11px] font-medium", className)} style={{ background: bg, color: fg }}>
      {file.ext}
    </span>
  );
}

/** Large viewer: previous/next, zoom for images, real previews for PDFs, video, audio and text. */
function FileViewer({ files, index, onIndex, onRemove }: { files: FileItem[]; index: number | null; onIndex: (i: number | null) => void; onRemove: (id: string) => void }) {
  const file = index !== null ? files[index] : undefined;
  const [zoom, setZoom] = useState(1);
  const [dir, setDir] = useState(0);
  // Page count for the PDF on screen, kept with its id so it never shows for another file.
  const [pdf, setPdf] = useState<(PdfInfo & { id: string }) | null>(null);
  const pdfInfo = file && pdf?.id === file.id ? pdf : null;
  const fileId = file?.id;
  const onPdfInfo = useCallback((i: PdfInfo) => fileId && setPdf({ ...i, id: fileId }), [fileId]);
  const zoomable = file?.kind === "image" || file?.kind === "pdf";
  const go = (n: number) => {
    if (index === null || files.length < 2) return;
    setDir(n);
    setZoom(1);
    onIndex((index + n + files.length) % files.length);
  };

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea,[contenteditable=true]")) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const download = () => {
    if (!file) return;
    const a = document.createElement("a");
    a.href = fileUrl(file.id, true);
    a.download = file.name;
    a.click();
  };

  return (
    <Viewer open={!!file} onOpenChange={(v) => !v && onIndex(null)} title={file?.name ?? "File"}>
      {file && (
        <>
          <header className="flex h-14 shrink-0 items-center gap-2 px-3 sm:px-4">
            <span className="flex min-w-0 flex-1 items-center gap-3">
              <span className="hidden size-8 shrink-0 items-center justify-center rounded-[8px] text-[10px] font-semibold sm:flex" style={{ background: TINT[file.kind][0], color: TINT[file.kind][1] }}>
                {file.ext}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">{file.name}</span>
                <span className="flex items-center gap-1.5 truncate text-[12px] text-faint">
                  {file.by} · {file.when}
                  {file.size && ` · ${file.size}`}
                </span>
              </span>
            </span>
            {pdfInfo && (
              <span className="hidden pr-2 tabular-nums text-[12px] text-muted sm:inline">
                Page {pdfInfo.page} of {pdfInfo.pages}
              </span>
            )}
            {zoomable && (
              <span className="hidden items-center sm:flex">
                <Tip label="Zoom out">
                  <Button variant="ghost" size="icon" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>
                    <MagnifyingGlassMinus size={16} />
                  </Button>
                </Tip>
                <button type="button" onClick={() => setZoom(1)} className="w-11 text-center tabular-nums text-[12px] text-muted hover:text-ink">
                  {Math.round(zoom * 100)}%
                </button>
                <Tip label="Zoom in">
                  <Button variant="ghost" size="icon" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(3, z + 0.25))}>
                    <MagnifyingGlassPlus size={16} />
                  </Button>
                </Tip>
              </span>
            )}
            <Tip label="Download">
              <Button variant="ghost" size="icon" aria-label="Download" onClick={download}>
                <DownloadSimple size={16} />
              </Button>
            </Tip>
            <Tip label="Remove">
              <Button variant="ghost" size="icon" aria-label="Remove file" onClick={() => onRemove(file.id)}>
                <Trash size={16} />
              </Button>
            </Tip>
            <Button variant="ghost" size="icon" aria-label="Close" onClick={() => onIndex(null)}>
              <X size={16} />
            </Button>
          </header>

          <div className="relative flex min-h-0 flex-1 items-stretch">
            {files.length > 1 && (
              <button
                type="button"
                aria-label="Previous file"
                onClick={() => go(-1)}
                className="absolute left-2 top-1/2 z-10 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-float text-ink-2 transition-colors hover:bg-hover sm:left-4"
              >
                <CaretLeft size={16} />
              </button>
            )}
            <AnimatePresence mode="popLayout" initial={false} custom={dir}>
              <motion.div
                key={file.id}
                custom={dir}
                initial={{ opacity: 0, x: dir * 40 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: dir * -40 }}
                transition={springSoft}
                className={cn(
                  "flex min-h-0 min-w-0 flex-1 items-center justify-center overflow-auto bg-hover-soft",
                  file.kind !== "pdf" && "px-3 py-3 sm:px-16 sm:py-6",
                )}
              >
                <Preview file={file} zoom={zoom} onPdfInfo={onPdfInfo} />
              </motion.div>
            </AnimatePresence>
            {files.length > 1 && (
              <button
                type="button"
                aria-label="Next file"
                onClick={() => go(1)}
                className="absolute right-2 top-1/2 z-10 inline-flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-float text-ink-2 transition-colors hover:bg-hover sm:right-4"
              >
                <CaretRight size={16} />
              </button>
            )}
          </div>

          <footer className="flex h-[76px] shrink-0 items-center gap-2 overflow-x-auto px-3 sm:justify-center sm:px-4">
            {files.map((f, i) => (
              <button
                key={f.id}
                type="button"
                aria-label={f.name}
                aria-current={i === index}
                onClick={() => {
                  setDir(i > (index ?? 0) ? 1 : -1);
                  setZoom(1);
                  onIndex(i);
                }}
                className={cn("relative w-[72px] shrink-0 rounded-[10px] p-0.5 transition-opacity", i === index ? "opacity-100" : "opacity-55 hover:opacity-90")}
              >
                {i === index && <motion.span layoutId="viewer-thumb" transition={springSoft} className="absolute inset-0 rounded-[11px] ring-[1.5px] ring-accent" />}
                <Thumb file={f} className="h-[46px] rounded-[8px] p-1.5 text-[9px]" />
              </button>
            ))}
            <span className="hidden pl-2 tabular-nums text-[12px] text-faint sm:inline">
              {(index ?? 0) + 1} of {files.length}
            </span>
          </footer>
        </>
      )}
    </Viewer>
  );
}

function Preview({ file, zoom, onPdfInfo }: { file: FileItem; zoom: number; onPdfInfo: (i: PdfInfo) => void }) {
  if (!file.url) return <Unsupported file={file} />;
  switch (file.kind) {
    case "image":
      return (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={file.url}
          alt={file.name}
          className="max-h-full max-w-full rounded-lg object-contain transition-transform duration-200"
          style={{ transform: `scale(${zoom})` }}
        />
      );
    case "pdf":
      return <PdfPages url={file.url} zoom={zoom} onInfo={onPdfInfo} fallback={<Unsupported file={file} reason="This PDF couldn’t be opened here." />} />;
    case "video":
      return <video src={file.url} controls className="max-h-full max-w-full rounded-lg bg-black" />;
    case "audio":
      return (
        <div className="flex w-full max-w-[460px] flex-col items-center gap-5 rounded-2xl bg-bg p-8">
          <span className="text-[15px] font-semibold">{file.name}</span>
          <audio src={file.url} controls className="w-full" />
        </div>
      );
    case "text":
    case "csv":
      return <TextPreview file={file} />;
    default:
      return <Unsupported file={file} />;
  }
}

function TextPreview({ file }: { file: FileItem }) {
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    fetch(file.url!)
      .then((r) => r.text())
      .then((t) => live && setText(t.slice(0, 200_000)))
      .catch(() => live && setText(""));
    return () => {
      live = false;
    };
  }, [file.url]);

  if (text === null) return <span className="text-faint">Opening…</span>;
  if (file.kind === "csv") {
    const sep = file.name.toLowerCase().endsWith(".tsv") ? "\t" : ",";
    const rows = text.trim().split(/\r?\n/).slice(0, 500).map((r) => r.split(sep));
    return (
      <div className="h-full w-full max-w-[1100px] overflow-auto rounded-xl bg-bg p-2">
        <table className="w-full text-left text-[13px]">
          <thead>
            <tr>
              {rows[0]?.map((c, i) => (
                <th key={i} className="sticky top-0 bg-bg px-3 py-2 font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(1).map((r, i) => (
              <tr key={i} className="odd:bg-hover-soft">
                {r.map((c, j) => (
                  <td key={j} className="whitespace-nowrap px-3 py-1.5 tabular-nums text-ink-2">
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return <pre className="h-full w-full max-w-[860px] overflow-auto whitespace-pre-wrap rounded-xl bg-bg p-6 text-[13px] leading-relaxed text-ink-2">{text || "This file is empty."}</pre>;
}

function Unsupported({ file, reason }: { file: FileItem; reason?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <span className="flex size-20 items-center justify-center rounded-2xl text-[13px] font-semibold" style={{ background: TINT[file.kind][0], color: TINT[file.kind][1] }}>
        {file.ext}
      </span>
      <span className="font-medium">{reason ?? "No preview for this kind of file yet"}</span>
      <span className="text-[12px] text-faint">Download it to open it in its own app.</span>
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import TextareaAutosize from "react-textarea-autosize";
import {
  ArrowUpRight,
  ArrowsOut,
  Check,
  ClockCounterClockwise,
  DownloadSimple,
  Envelope,
  FileText,
  GithubLogo,
  Globe,
  GoogleLogo,
  Image as ImageIcon,
  LinkSimple,
  ListBullets,
  Plus,
  Table,
  Trash,
  Upload,
  X,
} from "@/components/ui/icons";
import { useAskForChanges, useDeleteOutput, useSaveOutput } from "@/hooks/api/use-task-detail";
import { linkInfo, outputSummary, type Output, type OutputContent } from "@/lib/outputs";
import { Button } from "@/components/ui/button";
import { Viewer } from "@/components/ui/dialog";
import { ConfirmDelete } from "@/components/ui/confirm-delete";
import { Tip } from "@/components/ui/tooltip";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PlatformMark } from "@/components/agents/platforms";
import { NoteToolbar } from "@/components/blocks/note-toolbar";
import { cn } from "@/lib/utils";

const KIND_WORD = { doc: "document", sheet: "table", image: "image", email: "email", checklist: "checklist", file: "file", link: "link" } as const;
const KIND_ICON = { doc: FileText, sheet: Table, image: ImageIcon, email: Envelope, checklist: ListBullets, file: FileText, link: LinkSimple } as const;

/**
 * One thing an agent made, editable in place, with its version history.
 * `agent` is who to ask for changes (the task's agent), when there is one.
 */
export function OutputCard({ taskId, output, agent, canDelete = false }: { taskId: string; output: Output; agent?: { id: string; name: string }; canDelete?: boolean }) {
  const saveOutput = useSaveOutput(taskId);
  const deleteOutput = useDeleteOutput(taskId);
  const [full, setFull] = useState(false);
  const cur = output.versions[0]!;
  const Icon = KIND_ICON[cur.content.kind];
  const onChange = (content: OutputContent) => saveOutput.mutate({ title: output.title, content });
  const canExpand = cur.content.kind === "doc" || cur.content.kind === "sheet" || cur.content.kind === "image";
  // Writing sits straight on the page, like a note. Everything else keeps its tray.
  const writing = cur.content.kind === "doc";

  const header = (inViewer: boolean) => (
    <div className={cn("flex items-center gap-2", inViewer && "h-14 shrink-0 px-4")}>
      <Icon size={15} className="shrink-0 text-muted" />
      <span className="min-w-0 flex-1">
        <span className="font-semibold">{output.title}</span>{" "}
        <span className="text-[12px] text-faint">· {outputSummary(cur.content)}</span>
      </span>
      <VersionBadge output={output} />
      {/* Out of the way until you're on the work (or a menu of theirs is open); always there on touch. */}
      <span
        className={cn(
          "flex shrink-0 items-center gap-0.5",
          !inViewer &&
            "opacity-0 transition-opacity duration-150 group-focus-within/work:opacity-100 group-hover/work:opacity-100 has-[[data-state=open]]:opacity-100 [@media(hover:none)]:opacity-100",
        )}
      >
        {agent && !inViewer && <AskForChanges taskId={taskId} agent={agent} output={output.title} />}
        <History taskId={taskId} output={output} />
        {canExpand && !inViewer && (
          <Tip label="Open full screen">
            <Button variant="ghost" size="icon-sm" aria-label="Open full screen" onClick={() => setFull(true)}>
              <ArrowsOut size={14} />
            </Button>
          </Tip>
        )}
        {canDelete && !inViewer && (
          <ConfirmDelete
            question={`Delete “${output.title}”${output.versions.length > 1 ? ` and its ${output.versions.length} versions` : ""}? This can't be undone.`}
            action={`Delete ${KIND_WORD[cur.content.kind]}`}
            onConfirm={() => deleteOutput.mutate(output.id)}
          >
            <Button variant="ghost" size="icon-sm" aria-label={`Delete ${output.title}`}>
              <Trash size={14} />
            </Button>
          </ConfirmDelete>
        )}
      </span>
      {inViewer && (
        <Button variant="ghost" size="icon" aria-label="Close" onClick={() => setFull(false)}>
          <X size={16} />
        </Button>
      )}
    </div>
  );

  return (
    <div className="group/work flex flex-col gap-2.5">
      {header(false)}
      <div className={cn(!writing && "rounded-[14px] bg-hover-soft p-1")}>
        <Body key={cur.id} content={cur.content} onChange={onChange} />
      </div>
      {cur.content.source && <SourceLink url={cur.content.source} />}
      <Viewer open={full} onOpenChange={setFull} title={output.title}>
        {header(true)}
        <div className={cn("min-h-0 flex-1 overflow-auto px-4 sm:px-10", writing ? "pb-16 pt-4 sm:pt-8" : "bg-hover-soft py-6")}>
          <div className={cn("mx-auto", writing ? "max-w-[680px]" : "rounded-2xl bg-bg p-2 sm:p-6", cur.content.kind === "sheet" ? "max-w-[1400px]" : !writing && "max-w-[760px]")}>
            <Body key={`full-${cur.id}`} content={cur.content} onChange={onChange} large />
          </div>
          {cur.content.source && (
            <div className={cn("mx-auto mt-3", writing ? "max-w-[680px]" : "max-w-[760px]")}>
              <SourceLink url={cur.content.source} />
            </div>
          )}
        </div>
      </Viewer>
    </div>
  );
}

/** Not happy with it: tell the agent what to change, from here. */
function AskForChanges({ taskId, agent, output }: { taskId: string; agent: { id: string; name: string }; output: string }) {
  const ask = useAskForChanges(taskId);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const send = () => {
    const text = note.trim();
    if (!text || ask.isPending) return;
    ask.mutate(
      { note: `On “${output}”: ${text}`, agentId: agent.id },
      {
        onSuccess: () => {
          setOpen(false);
          setNote("");
          toast.success(`Sent to ${agent.name}. The task is open again until it's done.`);
        },
      },
    );
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="quiet" size="sm" className="shrink-0">
          Ask for changes
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[320px] p-3">
        <label htmlFor={`changes-${taskId}-${output}`} className="mb-1.5 block text-[13px] font-medium">
          What should {agent.name} change?
        </label>
        <TextareaAutosize
          id={`changes-${taskId}-${output}`}
          autoFocus
          minRows={3}
          maxRows={10}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) send();
          }}
          placeholder="Like: add a Sunday column and make the totals bold"
          className="w-full resize-none rounded-lg bg-hover-soft px-2.5 py-2 text-[13px] leading-relaxed outline-none placeholder:text-ghost focus:bg-hover"
        />
        <p className="mt-1.5 text-pretty text-[12px] text-faint">It goes on the task as a comment, and the task opens again until {agent.name} hands in a new version.</p>
        <Button variant="accent" size="sm" className="mt-2.5 w-full" disabled={!note.trim() || ask.isPending} onClick={send}>
          {ask.isPending ? "Sending…" : `Send to ${agent.name}`}
        </Button>
      </PopoverContent>
    </Popover>
  );
}

function VersionBadge({ output }: { output: Output }) {
  const cur = output.versions[0]!;
  const n = output.versions.length;
  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.span
        key={`${cur.by}-${n}`}
        initial={{ opacity: 0, y: 3 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -3 }}
        className={cn("hidden shrink-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] sm:inline-flex", cur.agent ? "text-faint" : "bg-accent-soft text-accent-ink")}
      >
        {cur.agent ? `v${n} · ${cur.by}` : `Edited by ${cur.by.split(" ")[0]} · v${n}`}
      </motion.span>
    </AnimatePresence>
  );
}

function History({ taskId, output }: { taskId: string; output: Output }) {
  const saveOutput = useSaveOutput(taskId);
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tip label="Version history">
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Version history">
            <ClockCounterClockwise size={14} />
          </Button>
        </PopoverTrigger>
      </Tip>
      <PopoverContent align="end" className="w-[280px]">
        <p className="px-2 pb-1 pt-1 text-[12px] text-muted">Versions</p>
        {output.versions.map((v, i) => (
          <div key={v.id} className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-float-item">
            {v.agent ? <AgentMark size={14} agent={{ name: v.by }} /> : <PersonAvatar user={{ id: v.authorId, name: v.by, avatarVersion: v.avatarVersion }} size={18} />}
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="truncate text-[13px]">{v.note}</span>
              <span className="text-[11px] text-faint">
                {v.by} · {v.time}
                {i === 0 && " · current"}
              </span>
            </span>
            {i > 0 && (
              <Button
                variant="quiet"
                size="sm"
                onClick={() => {
                  saveOutput.mutate({ title: output.title, content: v.content, note: `Restored “${v.note}”`, newVersion: true });
                  setOpen(false);
                  toast.success(`Restored “${v.note}”`);
                }}
              >
                Restore
              </Button>
            )}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function Body({ content, onChange, large }: { content: OutputContent; onChange: (c: OutputContent) => void; large?: boolean }) {
  switch (content.kind) {
    case "doc":
      return <DocEditor html={content.html} onChange={(html) => onChange({ kind: "doc", html })} large={large} />;
    case "sheet":
      return <SheetEditor content={content} onChange={onChange} />;
    case "image":
      return <ImageEditor content={content} onChange={onChange} large={large} />;
    case "email":
      return <EmailEditor content={content} onChange={onChange} />;
    case "checklist":
      return <ChecklistEditor content={content} onChange={onChange} />;
    case "file":
      return (
        <div className="flex items-center gap-3 p-3">
          <FileText size={18} className="text-muted" />
          <span className="flex-1 font-medium">{content.name}</span>
          <span className="text-[12px] text-faint">{content.size}</span>
        </div>
      );
    case "link":
      return <LinkCard url={content.url} />;
  }
}

/* ---------- Links ---------- */

/** A mark for where a link goes, from our own icons (nothing is fetched from the site). */
function Favicon({ host, size = 16 }: { host: string; size?: number }) {
  if (host === "claude.ai" || host.endsWith(".claude.ai")) return <PlatformMark platform="claude-ai" size={size} />;
  if (host.endsWith("chatgpt.com")) return <PlatformMark platform="chatgpt" size={size} />;
  if (host === "github.com") return <GithubLogo size={size} className="text-ink" />;
  if (host.endsWith("google.com")) return <GoogleLogo size={size} />;
  return <Globe size={size} className="text-muted" />;
}

/** Work that lives somewhere else: where it is, and a way to open it. */
function LinkCard({ url }: { url: string }) {
  const info = linkInfo(url);
  return (
    <div className="flex flex-col gap-2 rounded-[11px] bg-bg p-3.5">
      <a href={url} target="_blank" rel="noopener noreferrer" className="group flex items-center gap-3">
        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-hover-soft">
          <Favicon host={info.host} size={18} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-medium text-ink">{info.place}</span>
          <span className="truncate text-[12px] text-faint">{url.replace(/^https?:\/\//, "")}</span>
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[13px] text-ink-2 transition-colors group-hover:bg-hover group-hover:text-ink">
          Open
          <ArrowUpRight size={13} />
        </span>
      </a>
      {info.privateHint && <p className="text-pretty text-[12px] leading-relaxed text-faint">{info.privateHint}</p>}
    </div>
  );
}

/** The original, when the agent also made it somewhere else. */
function SourceLink({ url }: { url: string }) {
  const info = linkInfo(url);
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1.5 self-start rounded-md px-1 text-[12px] text-faint transition-colors hover:text-ink">
      <Favicon host={info.host} size={12} />
      <span className="truncate">Original in {info.place}</span>
      <ArrowUpRight size={11} className="shrink-0" />
    </a>
  );
}

/* ---------- Doc ---------- */

/**
 * Writing an agent handed in: plain type on the page, edited in place. Select
 * text for the same floating toolbar a note has. Edits save as you type.
 */
function DocEditor({ html, onChange, large }: { html: string; onChange: (html: string) => void; large?: boolean }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit.configure({ heading: { levels: [2, 3] }, link: { openOnClick: false, autolink: true, defaultProtocol: "https" } })],
    content: html,
    editorProps: { attributes: { "aria-label": "Document", class: cn("squircle-prose outline-none", large && "min-h-[50svh]") } },
    onUpdate: ({ editor: e }) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => onChange(e.getHTML()), 400);
    },
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <>
      {editor && <NoteToolbar editor={editor} without={DOC_WITHOUT} />}
      <EditorContent editor={editor} className="max-w-full" />
    </>
  );
}
// A handed-in doc has two heading sizes and no to-do lists.
const DOC_WITHOUT = ["h1", "todo"];

/* ---------- Sheet ---------- */

/** The widest a table column gets before its text wraps. */
const CELL_MAX_CH = 32;
const CELL_MAX = `calc(${CELL_MAX_CH}ch + 20px)`;

function SheetEditor({ content, onChange }: { content: Extract<OutputContent, { kind: "sheet" }>; onChange: (c: OutputContent) => void }) {
  const [draft, setDraft] = useState(content);
  const commit = (next: typeof content) => {
    setDraft(next);
    onChange(next);
  };
  // Text wraps inside its cell rather than scrolling, from the top left. Each
  // column grows with its longest text up to a cap, then wraps onto more lines.
  const cellClass =
    "block w-full resize-none bg-transparent px-2.5 py-[7px] text-left text-[13px] leading-[18px] outline-none transition-colors [overflow-wrap:anywhere] focus:bg-hover";
  const widths = draft.columns.map((c, j) => {
    const longest = Math.max(c.length, ...draft.rows.map((r) => (r[j] ?? "").length));
    return `calc(${Math.min(Math.max(longest, 8), CELL_MAX_CH)}ch + 20px)`;
  });
  return (
    <div className="flex flex-col gap-1">
      <div className="overflow-x-auto rounded-[11px] bg-bg">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr>
              {draft.columns.map((c, j) => (
                <th key={j} className="p-0 align-top font-semibold" style={{ width: widths[j], minWidth: widths[j], maxWidth: CELL_MAX }}>
                  <TextareaAutosize
                    aria-label={`Column ${j + 1} name`}
                    value={c}
                    minRows={1}
                    onChange={(e) => setDraft({ ...draft, columns: draft.columns.map((x, k) => (k === j ? e.target.value : x)) })}
                    onBlur={() => onChange(draft)}
                    className={cn(cellClass, "font-semibold")}
                  />
                </th>
              ))}
              <th className="w-8 p-0 align-top">
                <button type="button" aria-label="Add column" onClick={() => commit({ ...draft, columns: [...draft.columns, `Column ${draft.columns.length + 1}`], rows: draft.rows.map((r) => [...r, ""]) })} className="inline-flex size-8 items-center justify-center rounded-md text-ghost hover:bg-hover hover:text-ink">
                  <Plus size={12} />
                </button>
              </th>
            </tr>
          </thead>
          <tbody>
            {draft.rows.map((r, i) => (
              <tr key={i} className="group border-t border-rule">
                {draft.columns.map((_, j) => (
                  <td key={j} className="p-0 align-top" style={{ maxWidth: CELL_MAX }}>
                    <TextareaAutosize
                      aria-label={`Row ${i + 1}, ${draft.columns[j]}`}
                      value={r[j] ?? ""}
                      minRows={1}
                      onChange={(e) => setDraft({ ...draft, rows: draft.rows.map((row, k) => (k === i ? row.map((c, m) => (m === j ? e.target.value : c)) : row)) })}
                      onBlur={() => onChange(draft)}
                      className={cn(cellClass, "tabular-nums text-ink-2")}
                    />
                  </td>
                ))}
                <td className="w-8 p-0 align-top">
                  <button type="button" aria-label={`Delete row ${i + 1}`} onClick={() => commit({ ...draft, rows: draft.rows.filter((_, k) => k !== i) })} className="inline-flex size-8 items-center justify-center rounded-md text-ghost opacity-0 transition hover:bg-hover hover:text-ink group-hover:opacity-100 max-sm:opacity-100">
                    <Trash size={12} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button variant="quiet" size="sm" className="self-start" onClick={() => commit({ ...draft, rows: [...draft.rows, draft.columns.map(() => "")] })}>
        <Plus size={12} />
        Add row
      </Button>
    </div>
  );
}

/* ---------- Image ---------- */

function ImageEditor({ content, onChange, large }: { content: Extract<OutputContent, { kind: "image" }>; onChange: (c: OutputContent) => void; large?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState(content.caption);
  const replace = (f?: File) => {
    if (!f || !f.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      onChange({ ...content, src: String(reader.result), alt: f.name });
      toast.success("Image replaced. The old one is in the history.");
    };
    reader.readAsDataURL(f);
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="group relative overflow-hidden rounded-[11px] bg-bg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={content.src} alt={content.alt} className={cn("w-full object-contain", large ? "max-h-[70svh]" : "max-h-[320px]")} />
        <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity group-hover:opacity-100 max-sm:opacity-100">
          <Button variant="soft" size="sm" className="bg-float" onClick={() => input.current?.click()}>
            <Upload size={13} />
            Replace
          </Button>
          <Button asChild variant="soft" size="sm" className="bg-float">
            <a href={content.src} download="image">
              <DownloadSimple size={13} />
              <span className="sr-only">Download</span>
            </a>
          </Button>
        </div>
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { replace(e.target.files?.[0]); e.target.value = ""; }} />
      </div>
      <TextareaAutosize
        aria-label="Caption"
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        onBlur={() => caption !== content.caption && onChange({ ...content, caption })}
        placeholder="Add a caption"
        className="resize-none rounded-lg bg-transparent px-2.5 py-1 text-[13px] text-ink-2 outline-none focus:bg-bg"
      />
    </div>
  );
}

/* ---------- Email ---------- */

function EmailEditor({ content, onChange }: { content: Extract<OutputContent, { kind: "email" }>; onChange: (c: OutputContent) => void }) {
  const [d, setD] = useState(content);
  const save = () => (d.to !== content.to || d.subject !== content.subject || d.body !== content.body) && onChange(d);
  const line = "flex items-center gap-3 px-3.5 py-2 text-[13px]";
  return (
    <div className="flex flex-col rounded-[11px] bg-bg">
      <label className={line}>
        <span className="w-14 text-faint">To</span>
        <input value={d.to} onChange={(e) => setD({ ...d, to: e.target.value })} onBlur={save} className="min-w-0 flex-1 bg-transparent outline-none" />
      </label>
      <label className={cn(line, "border-t border-rule")}>
        <span className="w-14 text-faint">Subject</span>
        <input value={d.subject} onChange={(e) => setD({ ...d, subject: e.target.value })} onBlur={save} className="min-w-0 flex-1 bg-transparent font-medium outline-none" />
      </label>
      <TextareaAutosize
        aria-label="Email body"
        value={d.body}
        onChange={(e) => setD({ ...d, body: e.target.value })}
        onBlur={save}
        minRows={4}
        className="resize-none border-t border-rule bg-transparent px-3.5 py-3 text-[13px] leading-relaxed text-ink-2 outline-none"
      />
      <p className="px-3.5 pb-2.5 text-[11px] text-faint">Nothing is sent until you approve it.</p>
    </div>
  );
}

/* ---------- Checklist ---------- */

function ChecklistEditor({ content, onChange }: { content: Extract<OutputContent, { kind: "checklist" }>; onChange: (c: OutputContent) => void }) {
  const [items, setItems] = useState(content.items);
  const commit = (next: typeof items) => {
    setItems(next);
    onChange({ kind: "checklist", items: next });
  };
  return (
    <div className="flex flex-col rounded-[11px] bg-bg p-1.5">
      <AnimatePresence initial={false}>
        {items.map((it) => (
          <motion.div key={it.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="group flex items-center gap-2.5 rounded-lg px-1.5">
            <button
              type="button"
              role="checkbox"
              aria-checked={it.done}
              aria-label={it.text}
              onClick={() => commit(items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x)))}
              className={cn("inline-flex size-4 shrink-0 items-center justify-center rounded-[5px] transition-colors", it.done ? "bg-accent text-white" : "ring-[1.5px] ring-inset ring-disabled hover:ring-muted")}
            >
              {it.done && <Check size={10} weight="bold" />}
            </button>
            <input
              aria-label="Item"
              value={it.text}
              onChange={(e) => setItems(items.map((x) => (x.id === it.id ? { ...x, text: e.target.value } : x)))}
              onBlur={() => onChange({ kind: "checklist", items })}
              className={cn("h-8 min-w-0 flex-1 bg-transparent text-[13px] outline-none", it.done && "text-faint line-through")}
            />
            <button type="button" aria-label="Remove item" onClick={() => commit(items.filter((x) => x.id !== it.id))} className="inline-flex size-7 items-center justify-center rounded-md text-ghost opacity-0 transition hover:bg-hover hover:text-ink group-hover:opacity-100 max-sm:opacity-100">
              <Trash size={12} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
      <button type="button" onClick={() => commit([...items, { id: Math.random().toString(36).slice(2), text: "", done: false }])} className="flex h-8 items-center gap-2.5 rounded-lg px-1.5 text-[13px] text-faint hover:text-ink-2">
        <Plus size={13} />
        Add a step
      </button>
    </div>
  );
}

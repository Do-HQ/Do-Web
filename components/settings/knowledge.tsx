"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import TextareaAutosize from "react-textarea-autosize";
import { formatDistanceToNowStrict } from "date-fns";
import { toast } from "sonner";
import { BookOpen, DotsThree, FileText, Globe } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { LiveDot } from "@/components/ui/identity";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { useAddDoc, useAddLink, useKnowledge, useRefreshSource, useRemoveSource, useSetKnowledgeProfile } from "@/hooks/api/use-knowledge";
import { useIsAdmin } from "@/hooks/api/use-workspace";
import type { ApiKnowledgeItem } from "@/lib/api/types";
import { spring } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { DANGER_TEXT, Section, SettingsPage } from "./settings-ui";
import { SkeletonFields } from "@/components/ui/skeleton";
import { Empty } from "@/components/ui/empty";

const TEXT_FILES = ".txt,.md,.markdown,.csv,.json,.html,.htm";
const area =
  "-mx-2.5 w-[calc(100%+20px)] resize-none rounded-[10px] bg-transparent px-2.5 py-2 text-[15px] leading-relaxed text-body outline-none transition-colors placeholder:text-ghost";

/** Reads a text file in the browser. HTML files become their visible text. */
async function readTextFile(f: File): Promise<string> {
  if (f.size > 2_000_000) throw new Error(`${f.name} is too big. Text files up to 2 MB work.`);
  const text = await f.text();
  if (/\.html?$/i.test(f.name)) {
    const doc = new DOMParser().parseFromString(text, "text/html");
    doc.querySelectorAll("script,style,nav,footer").forEach((n) => n.remove());
    return doc.body.innerText;
  }
  return text;
}

function sizeLabel(chars: number) {
  const words = Math.round(chars / 6);
  return words < 1000 ? `${words} words` : `${(words / 1000).toFixed(words < 10_000 ? 1 : 0)}k words`;
}

export function KnowledgeSettings() {
  const q = useKnowledge();
  const admin = useIsAdmin();
  const setProfile = useSetKnowledgeProfile();
  const addLink = useAddLink();
  const addDoc = useAddDoc();
  const [link, setLink] = useState("");
  const [pasting, setPasting] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const k = q.data;

  const save = (field: "about" | "voice", value: string, before: string) => {
    if (value.trim() === before.trim()) return;
    setProfile.mutate({ [field]: value }, { onSuccess: () => toast.success(field === "about" ? "Description saved" : "Voice and style guide saved") });
  };

  return (
    <SettingsPage
      title="Knowledge"
      lead="What agents should know about your organization. They read the relevant parts with every task and plan, and follow it unless the task, its comments or a reviewer say otherwise."
    >
      {!k ? (
        q.error ? <p className="text-faint">{q.error.message}</p> : <SkeletonFields count={3} label="Loading knowledge" />
      ) : (
        <>
          <Section title="About your organization" hint="What you do, for whom, and anything every agent should keep in mind.">
            <TextareaAutosize
              key={`about-${k.about}`}
              aria-label="About your organization"
              defaultValue={k.about}
              readOnly={!admin}
              minRows={3}
              maxLength={2000}
              placeholder={admin ? "We're a bike shop in Lagos that builds commuter bikes to order. Our customers are mostly office workers…" : "Nothing yet. An admin can add this."}
              onBlur={(e) => admin && save("about", e.target.value, k.about)}
              className={cn(area, admin && "hover:bg-hover-soft focus:bg-hover-soft")}
            />
          </Section>

          <Section title="Voice and style guide" hint="How your writing should sound, words to use or avoid, formatting rules.">
            <TextareaAutosize
              key={`voice-${k.voice}`}
              aria-label="Voice and style guide"
              defaultValue={k.voice}
              readOnly={!admin}
              minRows={3}
              maxLength={4000}
              placeholder={admin ? "Friendly and plain. Short sentences. Say “bike”, never “unit”. Headlines in sentence case…" : "Nothing yet. An admin can add this."}
              onBlur={(e) => admin && save("voice", e.target.value, k.voice)}
              className={cn(area, admin && "hover:bg-hover-soft focus:bg-hover-soft")}
            />
          </Section>

          <Section
            title="Sources"
            hint="Your website, help pages, brand guides, product notes. Agents get the parts that match each task."
          >
            {admin && (
              <div className="flex flex-col gap-2 pb-2">
                <form
                  className="flex gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!link.trim()) return;
                    addLink.mutate({ url: link.trim() }, { onSuccess: () => setLink("") });
                  }}
                >
                  <label htmlFor="kb-link" className="sr-only">
                    Web address
                  </label>
                  <input
                    id="kb-link"
                    inputMode="url"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="Add a web page, like yourcompany.com/about"
                    className="h-9 min-w-0 flex-1 rounded-[9px] bg-hover-soft px-3 text-[16px] text-ink outline-none placeholder:text-ghost focus:bg-hover sm:text-[13px]"
                  />
                  <Button type="submit" variant="accent" size="lg" disabled={addLink.isPending || !link.trim()}>
                    {addLink.isPending ? "Adding…" : "Add page"}
                  </Button>
                </form>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Button variant="soft" size="sm" onClick={() => file.current?.click()} disabled={addDoc.isPending}>
                    Upload text files
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setPasting(true)}>
                    Paste text
                  </Button>
                  <span className="text-[12px] text-faint">.txt, .md, .csv, .html. For PDFs and Word files, paste the text for now.</span>
                </div>
                <input
                  ref={file}
                  type="file"
                  multiple
                  accept={TEXT_FILES}
                  hidden
                  onChange={async (e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    for (const f of files) {
                      try {
                        const body = (await readTextFile(f)).trim();
                        if (!body) throw new Error(`${f.name} has no text in it.`);
                        await addDoc.mutateAsync({ title: f.name.replace(/\.[^.]+$/, ""), body });
                        toast.success(`Added ${f.name}`);
                      } catch (err) {
                        if (err instanceof Error && !addDoc.isError) toast.error(err.message);
                      }
                    }
                  }}
                />
              </div>
            )}

            {k.items.length === 0 ? (
              <Empty icon={BookOpen} title="No sources yet">
                {admin ? "Add pages agents should read, like your website, docs or a style guide. Your website is a good first one." : "An admin can add pages for agents to read, like your website or docs."}
              </Empty>
            ) : (
              <div className="flex flex-col">
                <AnimatePresence initial={false}>
                  {k.items.map((item) => (
                    <motion.div key={item.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={spring} className="overflow-hidden">
                      <SourceRow item={item} admin={admin} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
          </Section>
        </>
      )}

      {pasting && <PasteModal onClose={() => setPasting(false)} />}
    </SettingsPage>
  );
}

function SourceRow({ item, admin }: { item: ApiKnowledgeItem; admin: boolean }) {
  const refresh = useRefreshSource();
  const remove = useRemoveSource();
  const Icon = item.kind === "link" ? Globe : FileText;
  return (
    <div className="group -mx-2 flex min-h-14 items-center gap-3 rounded-[10px] px-2 py-2 transition-colors hover:bg-hover-soft">
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-hover text-muted">
        <Icon size={15} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="truncate font-medium">{item.title}</span>
        <span className={cn("flex min-w-0 items-center gap-1.5 truncate text-[12px]", item.status === "failed" ? DANGER_TEXT : "text-faint")}>
          {item.status === "reading" && (
            <>
              <LiveDot className="size-1.5" /> Reading the page…
            </>
          )}
          {item.status === "failed" && <span className="truncate">{item.error || "Couldn't read it."}</span>}
          {item.status === "ready" && (
            <span className="truncate">
              {item.url ? `${item.url.replace(/^https?:\/\/(www\.)?/, "")} · ` : ""}
              {sizeLabel(item.chars)} · added {formatDistanceToNowStrict(new Date(item.createdAt), { addSuffix: true })}
              {item.addedBy && ` by ${item.addedBy}`}
            </span>
          )}
        </span>
      </span>
      {admin && (
        <Menu>
          <MenuTrigger asChild>
            <Button variant="quiet" size="icon-sm" aria-label={`More for ${item.title}`} className="size-7">
              <DotsThree size={16} />
            </Button>
          </MenuTrigger>
          <MenuContent align="end">
            {item.kind === "link" && (
              <>
                <MenuItem onSelect={() => window.open(item.url, "_blank", "noopener,noreferrer")}>Open page</MenuItem>
                <MenuItem onSelect={() => refresh.mutate(item.id)} disabled={item.status === "reading"}>
                  Read again
                </MenuItem>
                <MenuSeparator />
              </>
            )}
            <MenuItem danger onSelect={() => remove.mutate(item.id, { onSuccess: () => toast.success(`Removed ${item.title}`) })}>
              Remove
            </MenuItem>
          </MenuContent>
        </Menu>
      )}
    </div>
  );
}

function PasteModal({ onClose }: { onClose: () => void }) {
  const addDoc = useAddDoc();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  return (
    <Modal open onOpenChange={(v) => !v && onClose()} title="Paste text" description="A brand guide, product notes, an FAQ: anything agents should know.">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (!body.trim()) return;
          addDoc.mutate({ title: title.trim() || "Pasted notes", body }, { onSuccess: () => { toast.success("Added"); onClose(); } });
        }}
      >
        <input
          aria-label="Title"
          autoFocus
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Title, like “Brand guide”"
          className="h-9 rounded-[9px] bg-hover-soft px-3 text-[16px] text-ink outline-none placeholder:text-ghost focus:bg-hover sm:text-[13px]"
        />
        <TextareaAutosize
          aria-label="Text"
          value={body}
          minRows={8}
          maxRows={18}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Paste the text here"
          className="resize-none rounded-[9px] bg-hover-soft px-3 py-2.5 text-[16px] leading-relaxed text-ink outline-none placeholder:text-ghost focus:bg-hover sm:text-[13px]"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-[12px] text-faint tabular-nums">{body.trim() ? sizeLabel(body.length) : ""}</span>
          <div className="flex gap-1.5">
            <Button variant="ghost" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="accent" disabled={!body.trim() || addDoc.isPending}>
              {addDoc.isPending ? "Adding…" : "Add"}
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}

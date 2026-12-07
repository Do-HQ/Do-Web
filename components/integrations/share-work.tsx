"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Modal } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/integrations/brand-logos";
import { EmailEditor } from "@/components/integrations/email-editor";
import { NotionPicker } from "@/components/integrations/notion-picker";
import { useConnected, useSlackChannels } from "@/hooks/api/use-integrations";
import { integrationService } from "@/services";
import type { OutputContent } from "@/lib/outputs";
import { qk } from "@/lib/query-client";
import { cn } from "@/lib/utils";
import { textToHtml } from "@/lib/markdown-lite";

/**
 * What you can do with a task's work in your connected tools: send an email
 * from your Gmail or Outlook, save to Google Docs or Sheets, to Word or Excel
 * in OneDrive, or to Notion, and post to Slack. An email always offers a way
 * to send it; if no mail account is connected, the button says how.
 */
export function ShareWork({ taskId, outputId, title, content }: { taskId: string; outputId?: string; title?: string; content?: OutputContent }) {
  const google = useConnected("google");
  const slack = useConnected("slack");
  const gmail = useConnected("gmail");
  const microsoft = useConnected("microsoft");
  const notion = useConnected("notion");
  const [slackOpen, setSlackOpen] = useState(false);
  const [mail, setMail] = useState<"gmail" | "outlook" | null>(null);
  const [notionOpen, setNotionOpen] = useState(false);
  const isEmail = content?.kind === "email";
  const isSheet = content?.kind === "sheet";
  const mailable = isEmail || content?.kind === "doc";
  const anyMail = gmail || microsoft;

  const opened = (what: string) => ({ url }: { url: string }) =>
    toast.success(`Saved to ${what}`, { action: { label: "Open", onClick: () => window.open(url, "_blank", "noopener,noreferrer") } });
  const docs = useMutation({ mutationFn: () => integrationService.toDocs(taskId, outputId), onSuccess: opened("Google Docs"), onError: (err) => toast.error(err.message) });
  const sheets = useMutation({ mutationFn: () => integrationService.toSheets(taskId, outputId!), onSuccess: opened("Google Sheets"), onError: (err) => toast.error(err.message) });
  const office = useMutation({
    mutationFn: () => integrationService.toMicrosoft(taskId, outputId!),
    onSuccess: (r) => opened(`${r.app} in OneDrive`)(r),
    onError: (err) => toast.error(err.message),
  });

  const saved = !!outputId;
  const show = (isEmail || (anyMail && mailable)) || google || slack || (microsoft && saved) || (notion && saved && !isSheet);
  if (!show) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {mailable && gmail && (
        <Button variant={isEmail ? "accent" : "soft"} size="sm" className="gap-2" onClick={() => setMail("gmail")}>
          <BrandLogo brand="gmail" size={14} />
          Send with Gmail
        </Button>
      )}
      {mailable && microsoft && (
        <Button variant={isEmail && !gmail ? "accent" : "soft"} size="sm" className="gap-2" onClick={() => setMail("outlook")}>
          <BrandLogo brand="microsoft" size={13} />
          Send with Outlook
        </Button>
      )}
      {isEmail && !anyMail && (
        <Button variant="soft" size="sm" className="gap-2" asChild>
          <Link href="/settings/connections">
            <BrandLogo brand="gmail" size={14} />
            Connect your email to send
          </Link>
        </Button>
      )}
      {google && isSheet && saved && (
        <Button variant="soft" size="sm" className="gap-2" onClick={() => sheets.mutate()} disabled={sheets.isPending}>
          <BrandLogo brand="googleSheets" size={14} />
          {sheets.isPending ? "Saving…" : "Save to Google Sheets"}
        </Button>
      )}
      {google && !isEmail && !isSheet && (
        <Button variant="soft" size="sm" className="gap-2" onClick={() => docs.mutate()} disabled={docs.isPending}>
          <BrandLogo brand="googleDocs" size={14} />
          {docs.isPending ? "Saving…" : "Save to Google Docs"}
        </Button>
      )}
      {microsoft && saved && (
        <Button variant="soft" size="sm" className="gap-2" onClick={() => office.mutate()} disabled={office.isPending}>
          <BrandLogo brand="microsoft" size={13} />
          {office.isPending ? "Saving…" : isSheet ? "Save to Excel" : "Save to Word"}
        </Button>
      )}
      {notion && saved && !isSheet && (
        <Button variant="soft" size="sm" className="gap-2" onClick={() => setNotionOpen(true)}>
          <BrandLogo brand="notion" size={14} />
          Save to Notion
        </Button>
      )}
      {slack && !isSheet && (
        <Button variant="soft" size="sm" className="gap-2" onClick={() => setSlackOpen(true)}>
          <BrandLogo brand="slack" size={13} />
          Send to Slack
        </Button>
      )}
      {slack && <SlackDialog open={slackOpen} onOpenChange={setSlackOpen} taskId={taskId} outputId={outputId} />}
      {anyMail && mailable && content && (
        <GmailDialog open={!!mail} onOpenChange={(o) => !o && setMail(null)} via={mail ?? "gmail"} taskId={taskId} outputId={outputId} draft={draftOf(content, title)} />
      )}
      {notion && saved && (
        <NotionPicker
          open={notionOpen}
          onOpenChange={setNotionOpen}
          title="Save to Notion"
          description="Pick the page to put it under. It's saved as a new page; nothing else in Notion changes."
          onPick={async (p) => {
            try {
              const r = await integrationService.toNotion(taskId, outputId!, p.id);
              opened(`Notion, under ${p.title}`)(r);
            } catch (err) {
              toast.error((err as Error).message);
              throw err;
            }
          }}
        />
      )}
    </div>
  );
}

type Draft = { to: string; subject: string; html: string };

/**
 * The email to start from, formatted the way the work is: the agent's email,
 * or a document. A document written as an email ("To:", "Subject:" lines at
 * the top) gives the subject and recipients, and those lines leave the message.
 */
function draftOf(c: OutputContent, title?: string): Draft {
  if (c.kind === "email") return { to: c.to, subject: c.subject, html: textToHtml(c.body) };
  if (c.kind === "doc") return fromDoc(c.html, title ?? "");
  return { to: "", subject: title ?? "", html: "" };
}

const HEADER = /^\s*(from|to|cc|subject|subject line|alt(ernative)? subject lines?|preview( text)?|preheader)\s*:/i;

function fromDoc(html: string, title: string): Draft {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const blocks = Array.from(doc.body.children);
  let to = "";
  let subject = "";
  let cut = 0; // how many leading blocks are the email's header
  let afterLabel = false; // a list right under "Alt subject lines:" belongs to the header
  for (let i = 0; i < blocks.length && i < 12; i++) {
    const el = blocks[i]!;
    const text = (el.textContent ?? "").trim();
    if (el.tagName === "HR") {
      if (subject) cut = i + 1;
      break;
    }
    if (afterLabel && (el.tagName === "UL" || el.tagName === "OL")) {
      afterLabel = false;
      cut = i + 1;
      continue;
    }
    const m = HEADER.exec(text);
    if (!m) {
      if (text === "") continue;
      break;
    }
    const value = text.slice(m[0].length).trim();
    const key = m[1]!.toLowerCase();
    if (key === "to") to = value;
    else if (key.startsWith("subject") && !subject) subject = value;
    afterLabel = value === "";
    cut = i + 1;
  }
  if (!subject) return { to: "", subject: title, html };
  blocks.slice(0, cut).forEach((b) => b.remove());
  return { to, subject, html: doc.body.innerHTML.trim() };
}

const field = "rounded-[9px] bg-hover-soft px-3 text-[16px] text-ink outline-none placeholder:text-ghost focus:bg-hover sm:text-[13px]";

/** Check the email, change anything, send it from your own Gmail. Nothing goes out until you press Send. */
function GmailDialog({ open, onOpenChange, via, taskId, outputId, draft }: { open: boolean; onOpenChange: (o: boolean) => void; via: "gmail" | "outlook"; taskId: string; outputId?: string; draft: Draft }) {
  const outlook = via === "outlook";
  const qc = useQueryClient();
  const [form, setForm] = useState<Draft & { cc: string }>({ ...draft, cc: "" });
  const [shown, setShown] = useState(false);
  // Start from the latest version each time it opens.
  if (open !== shown) {
    setShown(open);
    if (open) setForm({ ...draft, cc: "" });
  }
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const send = useMutation({
    mutationFn: () => integrationService.toGmail(taskId, { to: form.to, cc: form.cc, subject: form.subject, html: form.html, outputId, via }),
    onSuccess: ({ sent }) => {
      toast.success(!sent || sent === 1 ? "Email sent" : `Email sent to ${sent} people`);
      qc.invalidateQueries({ queryKey: qk.task(taskId) });
      onOpenChange(false);
    },
    onError: (err) => toast.error(err.message),
  });
  const saveDraft = useMutation({
    mutationFn: () => integrationService.toGmail(taskId, { to: form.to, cc: form.cc, subject: form.subject, html: form.html, outputId, draft: true }),
    onSuccess: ({ url }) => {
      toast.success("Saved to your Gmail drafts", url ? { action: { label: "Open Gmail", onClick: () => window.open(url, "_blank", "noopener,noreferrer") } } : undefined);
      onOpenChange(false);
    },
    onError: (err) => toast.error(err.message),
  });
  const ready = form.to.trim() && form.subject.trim() && form.html.trim();

  return (
    <Modal open={open} onOpenChange={onOpenChange} title={outlook ? "Send with Outlook" : "Send with Gmail"} description={`It goes out from your ${outlook ? "Outlook" : "Gmail"}, formatted as you see it here. The task notes that it was sent.`} className="sm:max-w-[640px]">
      <form
        className="flex flex-col gap-3 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (ready) send.mutate();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted">To</span>
          <input value={form.to} onChange={set("to")} placeholder="ada@example.com, bo@example.com" className={cn(field, "h-9")} autoComplete="off" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted">Cc (optional)</span>
          <input value={form.cc} onChange={set("cc")} className={cn(field, "h-9")} autoComplete="off" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted">Subject</span>
          <input value={form.subject} onChange={set("subject")} maxLength={300} className={cn(field, "h-9")} />
        </label>
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted">Message</span>
          {/* Keyed so each opening starts from the latest version of the work. */}
          <EmailEditor key={String(shown)} html={form.html} onChange={(html) => setForm((f) => ({ ...f, html }))} />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {!outlook && (
            <Button type="button" variant="soft" disabled={!form.html.trim() || saveDraft.isPending || send.isPending} onClick={() => saveDraft.mutate()}>
              {saveDraft.isPending ? "Saving…" : "Save as draft"}
            </Button>
          )}
          <Button type="submit" variant="accent" className="gap-2" disabled={!ready || send.isPending || saveDraft.isPending}>
            <BrandLogo brand={outlook ? "microsoft" : "gmail"} size={outlook ? 13 : 14} />
            {send.isPending ? "Sending…" : "Send"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function SlackDialog({ open, onOpenChange, taskId, outputId }: { open: boolean; onOpenChange: (o: boolean) => void; taskId: string; outputId?: string }) {
  const { data, isPending, isError, error } = useSlackChannels(open);
  const [channel, setChannel] = useState("");
  const [note, setNote] = useState("");
  const send = useMutation({
    mutationFn: () => integrationService.toSlack(taskId, channel, note.trim(), outputId),
    onSuccess: ({ url }) => {
      const name = data?.find((c) => c.id === channel)?.name;
      toast.success(`Sent to #${name ?? "Slack"}`, url ? { action: { label: "Open", onClick: () => window.open(url, "_blank", "noopener,noreferrer") } } : undefined);
      setNote("");
      onOpenChange(false);
    },
    onError: (err) => toast.error(err.message),
  });

  return (
    <Modal open={open} onOpenChange={onOpenChange} title="Send to Slack" description="Posts this work to a channel, with a link back to the project.">
      <form
        className="flex flex-col gap-3 pt-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (channel) send.mutate();
        }}
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted">Channel</span>
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            disabled={isPending || isError}
            className="h-9 rounded-[9px] bg-hover-soft px-2.5 text-[16px] text-ink outline-none focus:bg-hover sm:text-[13px]"
          >
            <option value="">{isPending ? "Loading channels…" : isError ? "Couldn't load channels" : "Pick a channel"}</option>
            {data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.private ? "🔒 " : "#"}
                {c.name}
              </option>
            ))}
          </select>
          {isError && <span className="text-[12px] text-faint">{(error as Error).message}</span>}
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-muted">Note (optional)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={2000}
            rows={3}
            placeholder="Add context for the channel"
            className="resize-none rounded-[9px] bg-hover-soft px-3 py-2 text-[16px] text-ink outline-none placeholder:text-ghost focus:bg-hover sm:text-[13px]"
          />
        </label>
        <p className="text-[12px] text-faint">For a private channel, invite the Squircle app to it in Slack first.</p>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" variant="accent" className="gap-2" disabled={!channel || send.isPending}>
            <BrandLogo brand="slack" size={13} />
            {send.isPending ? "Sending…" : "Send to Slack"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

"use client";

import { useState } from "react";
import TextareaAutosize from "react-textarea-autosize";
import { BrandLogo } from "@/components/integrations/brand-logos";
import { EmailEditor } from "@/components/integrations/email-editor";
import { textToHtml, parseTable } from "@/lib/markdown-lite";
import type { DecisionAction } from "@/lib/workspace-store";
import { cn } from "@/lib/utils";

/**
 * What an agent wants Squircle to do in a connected tool, shown the way it
 * will go out. An email or a Slack post can be changed before approving; the
 * changes are what goes out.
 */
export function ActionPreview({ action, onEdit, readOnly }: { action: DecisionAction; onEdit: (args: Record<string, unknown>) => void; readOnly?: boolean }) {
  const a = action.args;
  const str = (k: string) => (typeof a[k] === "string" ? (a[k] as string) : "");
  const [edits, setEdits] = useState<Record<string, unknown>>({});
  const set = (k: string, v: unknown) => {
    const next = { ...edits, [k]: v };
    setEdits(next);
    onEdit(next);
  };
  const val = (k: string) => (k in edits ? String(edits[k]) : str(k));
  const line = "flex items-center gap-3 px-3.5 py-2 text-[13px]";
  const input = "min-w-0 flex-1 bg-transparent outline-none disabled:text-ink";

  if (action.kind === "gmail.send") {
    return (
      <Frame brand="gmail" label="Email, sent from your Gmail or Outlook">
        <div className="flex flex-col rounded-[11px] bg-bg">
          <label className={line}>
            <span className="w-14 text-faint">To</span>
            <input value={val("to")} disabled={readOnly} onChange={(e) => set("to", e.target.value)} className={input} />
          </label>
          <label className={cn(line, "border-t border-rule")}>
            <span className="w-14 text-faint">Cc</span>
            <input value={val("cc")} disabled={readOnly} onChange={(e) => set("cc", e.target.value)} className={input} />
          </label>
          <label className={cn(line, "border-t border-rule")}>
            <span className="w-14 text-faint">Subject</span>
            <input value={val("subject")} disabled={readOnly} onChange={(e) => set("subject", e.target.value)} className={cn(input, "font-medium")} />
          </label>
          <div className="border-t border-rule p-1.5">
            {readOnly ? (
              <div className="squircle-prose px-2 py-1.5" dangerouslySetInnerHTML={{ __html: textToHtml(str("body")) }} />
            ) : (
              <EmailEditor html={textToHtml(str("body"))} onChange={(html) => set("body", html)} />
            )}
          </div>
        </div>
      </Frame>
    );
  }
  if (action.kind === "slack.post") {
    return (
      <Frame brand="slack" label={`Slack post in #${str("channel").replace(/^#/, "")}`}>
        <TextareaAutosize
          aria-label="Slack message"
          value={val("text")}
          disabled={readOnly}
          onChange={(e) => set("text", e.target.value)}
          minRows={3}
          className="w-full resize-none rounded-[11px] bg-bg px-3.5 py-3 text-[14px] leading-relaxed text-ink-2 outline-none disabled:text-ink-2"
        />
      </Frame>
    );
  }
  if (action.kind === "google.save_doc") {
    return (
      <Frame brand="googleDocs" label={`New Google Doc: ${str("title")}`}>
        <div className="squircle-prose max-h-[45svh] overflow-y-auto rounded-[11px] bg-bg px-4 py-3" dangerouslySetInnerHTML={{ __html: textToHtml(str("content")) }} />
      </Frame>
    );
  }
  if (action.kind === "notion.save_page") {
    return (
      <Frame brand="notion" label={`New Notion page under ${str("parent")}: ${str("title")}`}>
        <div className="squircle-prose max-h-[45svh] overflow-y-auto rounded-[11px] bg-bg px-4 py-3" dangerouslySetInnerHTML={{ __html: textToHtml(str("content")) }} />
      </Frame>
    );
  }
  if (action.kind === "google.save_sheet") {
    const t = parseTable(str("content"));
    return (
      <Frame brand="googleSheets" label={`New Google Sheet: ${str("title")}`}>
        <div className="max-h-[45svh] overflow-auto rounded-[11px] bg-bg">
          {t ? (
            <table className="w-full text-[13px]">
              <thead>
                <tr>{t.columns.map((c, i) => <th key={i} className="max-w-[280px] px-3 py-2 text-left align-top font-medium text-muted [overflow-wrap:anywhere]">{c}</th>)}</tr>
              </thead>
              <tbody>
                {t.rows.length === 0 && (
                  <tr className="border-t border-rule">
                    <td colSpan={Math.max(1, t.columns.length)} className="px-3 py-3 text-faint">
                      Just the header row. The sheet has no data yet.
                    </td>
                  </tr>
                )}
                {t.rows.map((r, i) => (
                  <tr key={i} className="border-t border-rule">{r.map((c, j) => <td key={j} className="max-w-[280px] px-3 py-1.5 text-left align-top [overflow-wrap:anywhere]">{c}</td>)}</tr>
                ))}
              </tbody>
            </table>
          ) : (
            <pre className="whitespace-pre-wrap px-3.5 py-3 text-[12px]">{str("content")}</pre>
          )}
        </div>
      </Frame>
    );
  }
  if (action.kind === "calendar.create_event") {
    const when = (iso: string) => {
      const d = new Date(iso);
      return Number.isNaN(d.getTime()) ? iso : d.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
    };
    const end = new Date(str("end"));
    return (
      <Frame brand="googleCalendar" label="Event on your Google or Outlook calendar">
        <div className="flex flex-col gap-1.5 rounded-[11px] bg-bg px-4 py-3 text-[14px]">
          <span className="font-semibold">{str("title")}</span>
          <span className="text-ink-2">
            {when(str("start"))} – {Number.isNaN(end.getTime()) ? str("end") : end.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
          </span>
          {str("location") && <span className="text-muted">{str("location")}</span>}
          {str("attendees") && <span className="text-muted">Invites: {str("attendees")}</span>}
          {a.meet === true && <span className="text-muted">With a Google Meet link</span>}
          {str("body") && <p className="whitespace-pre-line pt-1 text-ink-2">{str("body")}</p>}
        </div>
      </Frame>
    );
  }
  return null;
}

function Frame({ brand, label, children }: { brand: "gmail" | "slack" | "googleDocs" | "googleSheets" | "googleCalendar" | "notion"; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="inline-flex items-center gap-1.5 text-[12px] text-faint">
        <BrandLogo brand={brand} size={13} />
        {label}
      </span>
      {children}
    </div>
  );
}

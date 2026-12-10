"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import TextareaAutosize from "react-textarea-autosize";
import type { Comment } from "@/lib/project-store";
import { outputSummary, type Output, type OutputVersion } from "@/lib/outputs";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { OutputCard } from "@/components/outputs/output-card";
import { ShareWork } from "@/components/integrations/share-work";
import { Mentions } from "@/lib/mentions";
import { rise } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { Empty } from "@/components/ui/empty";
import { ChatCircle, PencilSimple, Trash } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Tip } from "@/components/ui/tooltip";
import { useMe, useIsAdmin } from "@/hooks/api/use-workspace";
import { useDeleteComment, useEditComment } from "@/hooks/api/use-task-detail";

/**
 * The task's conversation, oldest first, like a chat: what people said, and
 * each piece of work an agent handed in at the moment it handed it in. Ask
 * for changes and the new version shows up after your comment, not above it.
 *
 * The current version of each output is shown in full (editable, with its
 * history) where the agent last handed it in; earlier hand-ins stay in the
 * thread as a short line, so the back and forth is easy to follow.
 */
type Item =
  | { kind: "comment"; at: number; comment: Comment }
  | { kind: "work"; at: number; output: Output; version: OutputVersion; current: boolean; number: number };

const time = (iso?: string) => (iso ? Date.parse(iso) : Date.now());

function threadItems(comments: Comment[], outputs: Output[]): Item[] {
  const items: Item[] = comments.map((c) => ({ kind: "comment", at: time(c.at), comment: c }));
  for (const o of outputs) {
    const n = o.versions.length;
    // Where the full card goes: the latest hand-in by an agent (a person's
    // edits change it in place), or the newest version if no agent made it.
    const anchor = o.versions.find((v) => v.agent) ?? o.versions[0]!;
    o.versions.forEach((v, i) => {
      const current = v === anchor;
      if (!current && !v.agent) return; // a person's edit, kept in the history
      items.push({ kind: "work", at: time(v.at), output: o, version: v, current, number: n - i });
    });
  }
  return items.sort((a, b) => a.at - b.at);
}

export function TaskThread({
  taskId,
  comments,
  outputs,
  agent,
  lit,
}: {
  taskId: string;
  comments: Comment[];
  outputs: Output[];
  agent?: { id: string; name: string };
  lit?: string | null;
}) {
  const items = threadItems(comments, outputs);
  const me = useMe().data?.user.id;
  const admin = useIsAdmin();
  // You can change what you said; you can remove it, and an admin can remove anything.
  const mine = (c: Comment) => !!me && !c.agent && c.authorId === me && !c.id.startsWith("temp-");
  // Work you added (its first version is yours), or any work if you're an admin.
  const ownsWork = (o: Output) => admin || (!!me && o.versions.at(-1)?.authorId === me);
  // Work that can go to a tool (Gmail, Docs, Slack): written work already saved on the server.
  const shareable = (o: Output) => ["doc", "email", "sheet"].includes(o.versions[0]?.content.kind ?? "") && /^[0-9a-fA-F-]{36}$/.test(o.id);

  return (
    <motion.section variants={rise} className="flex min-w-0 flex-col gap-4">
      <h3 className="text-[13px] font-semibold text-muted">Conversation</h3>
      <AnimatePresence initial={false}>
        {items.map((it) =>
          it.kind === "comment" ? (
            <CommentRow
              key={`c-${it.comment.id}`}
              c={it.comment}
              lit={lit === it.comment.id}
              taskId={taskId}
              canEdit={mine(it.comment)}
              canDelete={mine(it.comment) || (admin && !it.comment.id.startsWith("temp-"))}
            />
          ) : (
            <motion.div key={`w-${it.version.id}`} id={it.current ? `work-${it.output.id}` : undefined} variants={rise} initial="hidden" animate="show" className="flex scroll-mt-24 flex-col gap-2.5">
              <Handed version={it.version} title={it.output.title} number={it.number} current={it.current} />
              {it.current && (
                <div className="flex min-w-0 flex-col gap-2.5 pl-[30px] max-sm:pl-0">
                  <OutputCard taskId={taskId} output={it.output} agent={agent} canDelete={ownsWork(it.output)} />
                  {shareable(it.output) && <ShareWork taskId={taskId} outputId={it.output.id} title={it.output.title} content={it.output.versions[0]!.content} />}
                </div>
              )}
            </motion.div>
          ),
        )}
      </AnimatePresence>
      {items.length === 0 && (
        <Empty icon={ChatCircle} title="No conversation yet" className="min-h-[150px]">
          Comment below, mention someone with @, or use + to add a document, table, checklist or email. Work the agent hands in shows up here too.
        </Empty>
      )}
    </motion.section>
  );
}

function Who({ agent, name, authorId, avatarVersion }: { agent: boolean; name: string; authorId?: string; avatarVersion?: string }) {
  return agent ? <AgentMark size={20} className="mt-0.5 shrink-0" agent={{ name }} /> : <PersonAvatar user={{ id: authorId, name, avatarVersion }} size={22} />;
}

function CommentRow({ c, lit, taskId, canEdit, canDelete }: { c: Comment; lit: boolean; taskId: string; canEdit: boolean; canDelete: boolean }) {
  const editComment = useEditComment(taskId);
  const deleteComment = useDeleteComment(taskId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(c.text);
  const [confirming, setConfirming] = useState(false);

  const start = () => {
    setDraft(c.text);
    setEditing(true);
  };
  const save = () => {
    const text = draft.trim();
    setEditing(false);
    if (text && text !== c.text) editComment.mutate({ id: c.id, text });
  };

  return (
    <motion.div
      id={`comment-${c.id}`}
      variants={rise}
      initial="hidden"
      animate="show"
      exit={{ opacity: 0, height: 0 }}
      className={cn("group/comment -mx-2 flex scroll-mt-24 gap-2.5 rounded-[10px] px-2 py-1 transition-colors duration-700", lit && "bg-accent-soft")}
    >
      <Who agent={c.agent} name={c.who} authorId={c.authorId} avatarVersion={c.avatarVersion} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex items-center gap-1">
          <span className="min-w-0 truncate">
            <span className="font-semibold">{c.who}</span> <span className="text-[12px] text-faint">{c.time}</span>
            {c.edited && <span className="text-[12px] text-faint"> · edited</span>}
          </span>
          {(canEdit || canDelete) && !editing && (
            // Out of the way until you're on the comment; always there on touch.
            <span className="ml-auto flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-150 focus-within:opacity-100 group-hover/comment:opacity-100 [@media(hover:none)]:opacity-100">
              {canEdit && (
                <Tip label="Edit">
                  <Button variant="ghost" size="icon-sm" aria-label="Edit comment" onClick={start}>
                    <PencilSimple size={13} />
                  </Button>
                </Tip>
              )}
              {canDelete && (
                <Tip label="Delete">
                  <Button variant="ghost" size="icon-sm" aria-label="Delete comment" onClick={() => setConfirming(true)}>
                    <Trash size={13} />
                  </Button>
                </Tip>
              )}
            </span>
          )}
        </span>
        {editing ? (
          <span className="mt-1 flex flex-col gap-1.5">
            <TextareaAutosize
              autoFocus
              aria-label="Edit your comment"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onFocus={(e) => e.currentTarget.setSelectionRange(e.currentTarget.value.length, e.currentTarget.value.length)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  save();
                }
                if (e.key === "Escape") {
                  // Stop here, so Escape doesn't also close the task.
                  e.stopPropagation();
                  setEditing(false);
                }
              }}
              maxLength={8000}
              minRows={1}
              className="w-full resize-none rounded-[10px] bg-hover-soft px-2.5 py-2 text-[16px] leading-relaxed text-ink outline-none transition-colors focus:bg-hover sm:text-[13px]"
            />
            <span className="flex items-center justify-end gap-1">
              <span className="mr-auto text-[11px] text-faint">Enter to save · Esc to cancel</span>
              <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button variant="accent" size="sm" disabled={!draft.trim()} onClick={save} className="active:scale-[0.96]">
                Save
              </Button>
            </span>
          </span>
        ) : (
          <span className="whitespace-pre-wrap text-body [overflow-wrap:anywhere]">
            <Mentions text={c.text} />
          </span>
        )}
      </span>
      <Modal open={confirming} onOpenChange={setConfirming} title="Delete this comment?" description="It's removed for everyone on the task. This can't be undone.">
        <div className="flex justify-end gap-1.5">
          <Button variant="soft" size="md" onClick={() => setConfirming(false)}>
            Cancel
          </Button>
          <Button
            variant="accent"
            size="md"
            onClick={() => {
              setConfirming(false);
              deleteComment.mutate(c.id);
            }}
            className="active:scale-[0.96]"
          >
            Delete comment
          </Button>
        </div>
      </Modal>
    </motion.div>
  );
}

/** "Claude handed in Pricing table · v2", the line above a piece of work. */
function Handed({ version: v, title, number, current }: { version: OutputVersion; title: string; number: number; current: boolean }) {
  const verb = v.agent ? (number > 1 ? "handed in a new version of" : "handed in") : "added";
  return (
    <div className="-mx-2 flex items-start gap-2.5 px-2 py-1">
      <Who agent={v.agent} name={v.by} authorId={v.authorId} avatarVersion={v.avatarVersion} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <span>
          <span className="font-semibold">{v.by}</span> <span className="text-[12px] text-faint">{v.time}</span>
        </span>
        <span className={cn("text-body", !current && "text-muted")}>
          {verb} <span className="font-medium text-ink">{title}</span>
          {number > 1 && <span className="text-faint"> · v{number}</span>}
          {!current && <span className="text-faint"> · {outputSummary(v.content)} · replaced by a newer version</span>}
        </span>
      </span>
    </div>
  );
}

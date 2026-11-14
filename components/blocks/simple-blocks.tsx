"use client";

import { useProjectTasks } from "@/hooks/api/use-tasks";
import { Mentions } from "@/lib/mentions";
import { MentionInput } from "@/components/ui/mention-input";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { formatDistanceToNowStrict } from "date-fns";
import { useMe } from "@/hooks/api/use-workspace";
import { useProject } from "@/lib/project-store";
import type { Block } from "@/lib/types";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { rise } from "@/lib/motion";

/** A brief written from this project's own tasks (projects without seeded detail). */
function GenericBrief() {
  const tasks = useProjectTasks();
  const done = tasks.filter((t) => t.status === "done").length;
  const doing = tasks.filter((t) => t.status === "doing");
  const agentsBusy = doing.filter((t) => t.owner.kind === "agent").length;
  const text =
    tasks.length === 0
      ? "Nothing here yet. Add a task below and an agent will pick it up, or describe the project and Squircle will draft a plan."
      : `${done} of ${tasks.length} tasks done. ${doing.length} in progress${agentsBusy ? `, ${agentsBusy} of them by agents` : ""}.`;
  return (
    <div className="flex flex-col gap-2.5">
      <div className="flex items-center gap-2 text-muted">
        <span className="font-medium text-ink">Today</span>
        <span>· written by Squircle</span>
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.p key={text} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="max-w-[680px] text-[15px] leading-relaxed text-body">
          {text}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

export function BriefBlock() {
  return <GenericBrief />;
}

/** authorId (people) lets the avatar find their current photo among members. */
type ThreadMsg = { id: string; who: string; agent: boolean; text: string; time: string; authorId?: string };

/** A short discussion on the page. Messages are saved with the page. */
export function ThreadBlock({ block }: { block: Block }) {
  const setProps = useProject((s) => s.setBlockProps);
  const me = useMe().data?.user;
  const msgs = (Array.isArray(block.props?.messages) ? block.props.messages : []) as ThreadMsg[];
  const [draft, setDraft] = useState("");
  const send = () => {
    const text = draft.trim();
    if (!text) return;
    const msg: ThreadMsg = { id: crypto.randomUUID(), who: me?.name || "You", agent: false, text, time: new Date().toISOString(), authorId: me?.id };
    setProps(block.id, { messages: [...msgs, msg] });
    setDraft("");
  };
  const when = (t: string) => {
    const d = new Date(t);
    return Number.isNaN(d.getTime()) ? t : formatDistanceToNowStrict(d, { addSuffix: true });
  };
  return (
    <div className="flex max-w-[680px] flex-col gap-3">
      {msgs.length === 0 && <p className="text-faint">Start a discussion. Everyone in the workspace can see it.</p>}
      <AnimatePresence initial={false}>
        {msgs.map((m) => (
          <motion.div key={m.id} variants={rise} initial="hidden" animate="show" className="flex gap-2.5">
            {m.agent ? <AgentMark size={22} agent={{ name: m.who }} /> : <PersonAvatar user={{ id: m.authorId, name: m.who }} size={24} />}
            <span className="min-w-0">
              <span className="font-semibold">{m.who}</span> <span className="text-[12px] text-muted">{when(m.time)}</span>
              <br />
              <span className="whitespace-pre-wrap"><Mentions text={m.text} /></span>
            </span>
          </motion.div>
        ))}
      </AnimatePresence>
      <div className="flex items-start gap-2.5">
        <PersonAvatar user={me ?? { name: "You" }} size={24} />
        <div className="min-w-0 flex-1 rounded-[10px] bg-hover-soft px-3 py-[6px] transition-colors focus-within:bg-hover">
          <MentionInput value={draft} onChange={setDraft} onSubmit={send} placeholder="Reply, or @ someone…" aria-label="Reply" />
        </div>
      </div>
    </div>
  );
}

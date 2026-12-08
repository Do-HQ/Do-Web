"use client";

import { cn } from "@/lib/utils";
import { useChat, useSendMessage } from "@/hooks/api/use-chat";
import type { Comment } from "@/lib/project-store";

const NO_MESSAGES: Comment[] = [];
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUp, ChatCircle, X } from "@/components/ui/icons";
import { useJumpTo, useProject } from "@/lib/project-store";
import { rise, slideIn } from "@/lib/motion";
import { AgentMark, PersonAvatar } from "@/components/ui/identity";
import { CloseButton } from "@/components/ui/dialog";
import { MentionInput } from "@/components/ui/mention-input";
import { Mentions } from "@/lib/mentions";
import { useDirectory } from "@/lib/directory";
import { Empty } from "@/components/ui/empty";

/** Chat contents. Shown beside the page on wide screens, in a sheet on narrow ones. */
export function ChatBody({ inSheet }: { inSheet?: boolean }) {
  const projectId = useProject((s) => s.projectId);
  const chat = useChat(projectId);
  const messages = chat.data ?? NO_MESSAGES;
  // Opened from a notification: land on that message, briefly highlighted.
  const lit = useJumpTo("message", messages.map((m) => m.id));
  const sendMessage = useSendMessage(projectId);
  const send = (text: string) => text.trim() && sendMessage.mutate(text.trim());
  const setUi = useProject((s) => s.setUi);
  const [draft, setDraft] = useState("");
  const dir = useDirectory();
  // Who's in the chat: the workspace's people and agents (projects don't have their own members yet).
  const firstNames = dir.people.map((p) => p.name.split(" ")[0]);
  const who = !dir.ready
    ? ""
    : `${firstNames.length > 2 ? `${firstNames.slice(0, 2).join(", ")} +${firstNames.length - 2}` : firstNames.join(" and ")} · ${dir.agents.length} ${dir.agents.length === 1 ? "agent" : "agents"}`;
  const endRef = useRef<HTMLDivElement>(null);

  // Opened on a linked message: stay there instead of jumping to the newest,
  // until you send something yourself.
  const linked = useProject((s) => s.anchor?.kind === "message");
  const holdRef = useRef(false);
  // Runs before the scroll below (effects run in order).
  useEffect(() => {
    if (linked) holdRef.current = true;
  }, [linked]);
  useEffect(() => {
    if (holdRef.current) return;
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length]);

  const submit = () => {
    holdRef.current = false;
    send(draft);
    setDraft("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center gap-2 px-4">
        <span className="flex-1 font-semibold">Chat</span>
        <span className="truncate text-[12px] text-muted">{who}</span>
        {inSheet ? (
          <CloseButton className="-mr-2" />
        ) : (
          <button
            type="button"
            aria-label="Close chat"
            onClick={() => setUi({ chatOpen: false })}
            className="-mr-2 inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-hover"
          >
            <X size={16} />
          </button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-4 pb-4 pt-2">
        {chat.isSuccess && messages.length === 0 && (
          <Empty icon={ChatCircle} title="Start the conversation" className="my-auto">
            Ask a question, share an update, or @mention an agent to hand it work. Everyone on the project sees it.
          </Empty>
        )}
        <AnimatePresence initial={false}>
          {messages.map((m) => {
            return (
              <motion.div
                key={m.id}
                id={`message-${m.id}`}
                variants={rise}
                initial="hidden"
                animate="show"
                className={cn("-mx-2 flex gap-2.5 rounded-[10px] px-2 py-1 transition-colors duration-700", lit === m.id && "bg-accent-soft")}
              >
                {m.agent ? (
                  <AgentMark
                    size={20}
                    className="mt-0.5"
                    agent={{ name: m.who }}
                  />
                ) : (
                  <PersonAvatar
                    user={{
                      id: m.authorId,
                      name: m.who,
                      avatarVersion: m.avatarVersion,
                    }}
                    size={24}
                  />
                )}
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex items-baseline gap-1.5">
                    <span className="font-semibold">{m.who}</span>
                    <span className="text-[12px] text-muted">{m.time}</span>
                  </span>
                  <span className="whitespace-pre-wrap text-body">
                    <Mentions text={m.text} />
                  </span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
        <div ref={endRef} />
      </div>
      <div className="shrink-0 p-3 pb-[max(12px,env(safe-area-inset-bottom))]">
        <div className="flex items-end gap-1.5 rounded-[12px] bg-hover-soft p-1 pl-3 transition-colors focus-within:bg-hover">
          <div className="min-w-0 flex-1 py-[7px]">
            <MentionInput
              value={draft}
              onChange={setDraft}
              onSubmit={submit}
              placeholder="Message the team, or @ someone…"
              aria-label="Message"
            />
          </div>
          <button
            type="button"
            onClick={submit}
            disabled={!draft.trim()}
            aria-label="Send"
            className="inline-flex size-[34px] shrink-0 items-center justify-center rounded-[9px] bg-accent-soft text-accent-ink transition-opacity disabled:opacity-40"
          >
            <ArrowUp size={15} weight="regular" />
          </button>
        </div>
      </div>
    </div>
  );
}

export function ChatPanel() {
  return (
    <motion.aside
      variants={slideIn}
      initial="hidden"
      animate="show"
      exit="exit"
      aria-label="Project chat"
      className="sticky top-0 h-svh w-[400px] shrink-0 pl-2"
    >
      <ChatBody />
    </motion.aside>
  );
}

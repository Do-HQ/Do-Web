"use client";

import { useProjectTask, useTaskActions } from "@/hooks/api/use-tasks";
import { useAddComment, useTaskDetail } from "@/hooks/api/use-task-detail";
import { useProjectData } from "@/hooks/api/use-projects";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { ArrowsIn, ArrowsOut, Check, LinkSimple, Trash } from "@/components/ui/icons";
import { Tip } from "@/components/ui/tooltip";
import { useIsPhone } from "@/hooks/use-media";
import { useJumpTo, useProject, type Comment } from "@/lib/project-store";
import type { Task } from "@/lib/types";
import { rise, stagger } from "@/lib/motion";
import { Sheet, CloseButton } from "@/components/ui/dialog";
import { Close as DialogClose } from "@radix-ui/react-dialog";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AgentMark, LiveDot, PersonAvatar } from "@/components/ui/identity";
import { PRIORITY_LABEL, PriorityIcon, StatusIcon, statusOf } from "@/components/ui/status";
import { DuePicker, OwnerMenu, PriorityMenu, SectionIcon, SectionPicker, StartPicker, StatusMenu } from "./task-fields";
import { useProjectStatuses } from "@/hooks/api/use-statuses";
import { TaskSteps } from "./task-steps";
import { TaskTimeline } from "./task-timeline";
import { TaskChanges } from "./task-changes";
import { TaskRelay, useRelayedAgent } from "./task-relay";
import { TeamChip } from "./task-team";
import { cn } from "@/lib/utils";
import { format, parseISO } from "date-fns";
import { TaskImpact } from "./task-impact";
import { Mentions } from "@/lib/mentions";
import type { Output } from "@/lib/outputs";
import { OutputCard } from "@/components/outputs/output-card";
import { ShareWork } from "@/components/integrations/share-work";
import { MentionInput } from "@/components/ui/mention-input";
import { ArrowUp, Play } from "@/components/ui/icons";

const NO_COMMENTS: Comment[] = [];
const NO_OUTPUTS: Output[] = [];

const WIDE_KEY = "squircle.taskSheet.wide";

export function TaskSheet() {
  const id = useProject((s) => s.openTaskId);
  const task = useProjectTask(id);
  const open = useProject((s) => s.openTask);
  // Wider for work that needs room (a big sheet, a long doc). Remembered.
  // Read on first render: the panel is a portal, so it never renders on the server.
  const [wide, setWide] = useState(() => typeof window !== "undefined" && localStorage.getItem(WIDE_KEY) === "1");
  const toggleWide = () =>
    setWide((w) => {
      localStorage.setItem(WIDE_KEY, w ? "0" : "1");
      return !w;
    });
  return (
    <Sheet
      className={cn("transition-[width] duration-300 ease-out", wide && "w-[min(1120px,100vw)]")}
      open={!!id && !!task}
      onOpenChange={(v) => {
        if (v) return;
        open(null);
        // Drop ?task= so a reload doesn't reopen the panel.
        if (window.location.search.includes("task=")) window.history.replaceState(null, "", window.location.pathname);
      }}
      title={task?.title ?? "Task"}
      footer={task && <CommentComposer key={task.id} task={task} />}
    >
      {task && <TaskBody task={task} wide={wide} onToggleWide={toggleWide} />}
    </Sheet>
  );
}

function TaskBody({ task, wide, onToggleWide }: { task: Task; wide: boolean; onToggleWide: () => void }) {
  const phone = useIsPhone();
  const actions = useTaskActions();
  const openTask = useProject((s) => s.openTask);
  const detail = useTaskDetail(task.id).data;
  const comments = detail?.comments ?? NO_COMMENTS;
  // Opened from a notification: land on that comment, briefly highlighted.
  const lit = useJumpTo("comment", comments.map((c) => c.id));
  const outputs = detail?.outputs ?? NO_OUTPUTS;
  const projectId = useProject((s) => s.projectId);
  const projectName = useProjectData(projectId).data?.project.name ?? "Project";
  const status = statusOf(task, useProjectStatuses());
  const [change, setChange] = useState("");
  const isAgent = task.owner.kind === "agent";
  // A tool someone runs by hand is started from its relay panel, not by the agent runner.
  const relayed = !!useRelayedAgent(task);
  const waiting = task.status !== "done" && !!actions.openDecisionFor(task.id);
  const working = !!task.live && !waiting;

  const copyLink = async () => {
    const url = `${window.location.origin}/p/${projectId}?task=${task.id}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link copied");
    } catch {
      toast.info(url);
    }
  };

  const field = "inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2 transition-colors hover:bg-hover";

  return (
    <motion.div variants={stagger(0.05)} initial="hidden" animate="show" className="flex flex-col gap-8 px-5 pb-10 pt-3 sm:px-8">
      <div className="flex h-10 items-center gap-1">
        <nav aria-label="Breadcrumb" className="flex min-w-0 flex-1 items-center gap-1.5 text-muted">
          <DialogClose className="truncate rounded-sm transition-colors hover:text-ink">{projectName}</DialogClose>
          <span aria-hidden>/</span>
          <span aria-current="page" className="tabular-nums text-[12px] text-faint">
            {task.key}
          </span>
        </nav>
        {!phone && (
          <Tip label={wide ? "Narrower" : "Wider, for big outputs"}>
            <Button variant="ghost" size="icon" aria-label={wide ? "Make the panel narrower" : "Make the panel wider"} aria-pressed={wide} onClick={onToggleWide}>
              {wide ? <ArrowsIn size={16} /> : <ArrowsOut size={16} />}
            </Button>
          </Tip>
        )}
        <Button variant="ghost" size="icon" aria-label="Copy link" onClick={copyLink}>
          <LinkSimple size={16} />
        </Button>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Delete task">
              <Trash size={16} />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-[220px] p-3">
            <p className="mb-2.5">Delete {task.key}? This can&apos;t be undone.</p>
            <Button variant="soft" size="sm" className="w-full text-[#B42318] dark:text-[#F97066]" onClick={() => {
                actions.remove(task.id);
                openTask(null);
              }}>
              Delete task
            </Button>
          </PopoverContent>
        </Popover>
        <CloseButton />
      </div>

      <motion.div variants={rise} className="flex flex-col gap-3">
        <label htmlFor={`title-${task.id}`} className="sr-only">
          Title
        </label>
        <input
          id={`title-${task.id}`}
          defaultValue={task.title}
          onBlur={(e) => {
            const t = e.target.value.trim();
            if (t && t !== task.title) actions.rename(task.id, t);
          }}
          onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          className="-mx-1 w-full rounded-md bg-transparent px-1 text-[24px] font-semibold leading-tight tracking-[-0.02em] outline-none focus:bg-hover-soft"
        />
        <div className="-ml-2 flex flex-wrap items-center gap-0.5 text-ink-2">
          <StatusMenu task={task}>
            <button type="button" className={cn(field, task.status === "doing" && "text-accent-ink")}>
              <StatusIcon status={task.status} size={13} />
              <span className="max-w-[160px] truncate">{status.name}</span>
            </button>
          </StatusMenu>
          <OwnerMenu task={task}>
            <button type="button" className={field}>
              <TeamChip task={task} className="text-[13px]" />
            </button>
          </OwnerMenu>
          <PriorityMenu task={task}>
            <button type="button" className={field}>
              <PriorityIcon priority={task.priority} />
              {PRIORITY_LABEL[task.priority]}
            </button>
          </PriorityMenu>
          <SectionPicker task={task} tip={task.label && task.label.length > 22 ? task.label : undefined}>
            <button type="button" className={cn(field, !task.label && "text-faint")}>
              <SectionIcon size={13} className={task.label ? "text-muted" : undefined} />
              <span className="max-w-[160px] truncate">{task.label || "Section"}</span>
            </button>
          </SectionPicker>
          <StartPicker task={task}>
            <button type="button" className={cn(field, !(task as { startDate?: string }).startDate && "text-faint")}>
              {(task as { startDate?: string }).startDate ? `Starts ${format(parseISO((task as { startDate?: string }).startDate!), "MMM d")}` : "Start date"}
            </button>
          </StartPicker>
          <DuePicker task={task}>
            <button type="button" className={field}>
              {task.due && task.due !== "—" ? `Due ${task.due}` : "Set due date"}
            </button>
          </DuePicker>
          {isAgent && !relayed && task.status !== "done" && !waiting && !working && (
            <Button variant="ghost" size="sm" className="ml-1 text-accent-ink" onClick={() => actions.run(task.id)}>
              <Play size={12} />
              Start agent
            </Button>
          )}
          {working && (
            <span className="ml-1.5 inline-flex items-center gap-1.5 text-[12px] text-accent-ink">
              <LiveDot className="size-1.5" />
              {task.live}
            </span>
          )}
        </div>
      </motion.div>

      <TaskImpact taskId={task.id} projectId={task.projectId} done={task.status === "done"} />

      {relayed && (
        <motion.section variants={rise} className="empty:hidden">
          <TaskRelay task={task} />
        </motion.section>
      )}

      {isAgent && !relayed && (
        <motion.section variants={rise}>
          <TaskSteps task={task} />
        </motion.section>
      )}

      {/* The branch's changes and pull request, when the project is linked to GitHub. */}
      <motion.section variants={rise} className="empty:hidden">
        <TaskChanges taskId={task.id} isAgent={isAgent} />
      </motion.section>

      {/* Any agent's runs on it, including ones from before it changed hands. */}
      <motion.section variants={rise} className="empty:hidden">
        <TaskTimeline taskId={task.id} />
      </motion.section>

      {outputs.length > 0 && (
        <motion.section variants={rise} className="flex flex-col gap-6">
          <h3 className="-mb-3 text-[13px] font-semibold text-muted">{isAgent ? "What it made" : "Work"}</h3>
          {outputs.map((o) => (
            <OutputCard key={o.id} taskId={task.id} output={o} agent={task.owner.kind === "agent" && !relayed ? { id: task.owner.id, name: task.owner.name } : undefined} />
          ))}
          {(() => {
            const doc = outputs.find((o) => o.versions[0]?.content.kind === "doc");
            return doc && /^[0-9a-fA-F-]{36}$/.test(doc.id) ? <ShareWork taskId={task.id} outputId={doc.id} /> : null;
          })()}
        </motion.section>
      )}

      <AnimatePresence mode="wait" initial={false}>
        {waiting ? (
          <motion.div key="wait" variants={rise} initial="hidden" animate="show" exit="exit" className="flex flex-col gap-3">
            <span className="inline-flex items-center gap-2 font-medium text-accent-ink">
              <LiveDot className="size-1.5" />
              The {task.owner.kind === "agent" ? task.owner.name : "agent"} is waiting for you.
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <Button variant="accent" size="lg" onClick={() => actions.approve(task.id)}>
                <Check size={14} weight="bold" />
                Approve
              </Button>
              <label htmlFor={`change-${task.id}`} className="sr-only">
                Ask for changes
              </label>
              <input
                id={`change-${task.id}`}
                value={change}
                onChange={(e) => setChange(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && change.trim()) {
                    actions.requestChanges(task.id, change.trim());
                    setChange("");
                  }
                }}
                placeholder="or say what to change, then Enter…"
                className="h-9 min-w-[200px] flex-1 bg-transparent px-2 text-[14px] text-ink outline-none"
              />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      <motion.section variants={rise} className="flex flex-col gap-3.5">
        <h3 className="text-[13px] font-semibold text-muted">Comments</h3>
        <AnimatePresence initial={false}>
          {comments.map((c) => (
            <motion.div
              key={c.id}
              id={`comment-${c.id}`}
              variants={rise}
              initial="hidden"
              animate="show"
              className={cn("-mx-2 flex scroll-mt-24 gap-2.5 rounded-[10px] px-2 py-1 transition-colors duration-700", lit === c.id && "bg-accent-soft")}
            >
              {c.agent ? <AgentMark size={20} className="mt-0.5" agent={{ name: c.who }} /> : <PersonAvatar user={{ id: c.authorId, name: c.who, avatarVersion: c.avatarVersion }} size={22} />}
              <span className="flex min-w-0 flex-col gap-0.5">
                <span>
                  <span className="font-semibold">{c.who}</span> <span className="text-[12px] text-faint">{c.time}</span>
                </span>
                <span className="whitespace-pre-wrap text-body"><Mentions text={c.text} /></span>
              </span>
            </motion.div>
          ))}
        </AnimatePresence>
        {comments.length === 0 && <p className="text-faint">No comments yet. Mention someone with @ to bring them in.</p>}
      </motion.section>
    </motion.div>
  );
}

/** Pinned to the bottom of the sheet so you can comment without scrolling. */
function CommentComposer({ task }: { task: Task }) {
  const addComment = useAddComment(task.id);
  const [text, setText] = useState("");
  const send = () => {
    if (!text.trim()) return;
    addComment.mutate(text.trim());
    setText("");
  };
  return (
    <div className="bg-bg px-5 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 sm:px-8">
      <div className="flex items-end gap-1.5 rounded-[12px] bg-hover-soft p-1 pl-3 transition-colors focus-within:bg-hover">
        <div className="min-w-0 flex-1 py-[7px]">
          <MentionInput value={text} onChange={setText} onSubmit={send} placeholder="Comment, or @ someone…" aria-label="Add a comment" />
        </div>
        <button
          type="button"
          onClick={send}
          disabled={!text.trim()}
          aria-label="Send comment"
          className="inline-flex size-[34px] shrink-0 items-center justify-center rounded-[9px] bg-accent-soft text-accent-ink transition-opacity disabled:opacity-40"
        >
          <ArrowUp size={15} weight="regular" />
        </button>
      </div>
    </div>
  );
}

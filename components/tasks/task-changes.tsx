"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { toast } from "sonner";
import { formatDistanceToNowStrict } from "date-fns";
import { useDispatch, useSendFeedback, useSetChangesCode, useTaskCode } from "@/hooks/api/use-code";
import type { CodeCheck, FileChange, ReviewComment, TaskCode } from "@/services";
import { ArrowUp, CaretDown, CaretRight, Check, Copy, GithubLogo, Play, Spinner, X } from "@/components/ui/icons";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/ui/menu";
import { Button } from "@/components/ui/button";
import { LiveDot } from "@/components/ui/identity";
import { easeOut } from "@/lib/motion";
import { cn } from "@/lib/utils";

/**
 * The task's code, GitHub-style: its branch against the base, file by file as
 * a unified diff, and the pull request with its checks and review comments.
 * It updates live from GitHub's webhooks (and a quiet poll while open).
 */
export function TaskChanges({ taskId, isAgent }: { taskId: string; isAgent: boolean }) {
  const { data } = useTaskCode(taskId);
  if (!data?.repo) return null;
  // Not every task changes code. Until the work does (the agent asks for its
  // branch, pushes, or it runs in GitHub Actions), say what will happen instead.
  const code = data.code;
  const started = !!code && (!!data.compare || !!data.pr || !!code.dispatchedAt || data.changesCode === true);
  if (!started) {
    if (!isAgent && !data.repo.actionsRunner) return null;
    return <CodeChoice taskId={taskId} data={data} isAgent={isAgent} />;
  }
  return <Changes taskId={taskId} data={data} isAgent={isAgent} />;
}

const CHOICES = [
  { value: null, label: "Agent decides" },
  { value: true, label: "Changes code" },
  { value: false, label: "No code changes" },
] as const;

/** Before any code work: whether this task changes code, and a way to run it in GitHub Actions. */
function CodeChoice({ taskId, data, isAgent }: { taskId: string; data: TaskCode; isAgent: boolean }) {
  const dispatch = useDispatch(taskId);
  const set = useSetChangesCode(taskId);
  const choice = data.changesCode;
  const current = CHOICES.find((c) => c.value === choice) ?? CHOICES[0];
  const hint =
    choice === false
      ? "The work is handed in here, with no branch or pull request."
      : choice === true
        ? `It gets its own branch, and the work comes back as a pull request${isAgent ? " once the agent pushes" : ""}.`
        : "The agent makes a branch and a pull request only if the work needs code changes.";

  return (
    <div className="flex flex-col gap-2">
      <h3 className="text-[13px] font-semibold text-muted">Code</h3>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-faint">
        <GithubLogo size={14} className="text-muted" />
        <a href={`https://github.com/${data.repo!.repo}`} target="_blank" rel="noreferrer" className="text-ink-2 transition-colors hover:text-ink">
          {data.repo!.repo}
        </a>
        <Menu>
          <MenuTrigger asChild>
            <button
              type="button"
              aria-label={`Does this task change code? ${current.label}`}
              className="inline-flex h-7 items-center gap-1 rounded-[7px] px-2 text-ink-2 transition-colors hover:bg-hover"
            >
              {current.label}
              <CaretDown size={12} className="text-faint" />
            </button>
          </MenuTrigger>
          <MenuContent>
            {CHOICES.map((c) => (
              <MenuItem key={String(c.value)} checked={c.value === choice} onSelect={() => c.value !== choice && set.mutate(c.value)}>
                {c.label}
              </MenuItem>
            ))}
          </MenuContent>
        </Menu>
        {data.repo!.actionsRunner && choice !== false && (
          <Button variant="ghost" size="sm" className="text-accent-ink" disabled={dispatch.isPending} onClick={() => dispatch.mutate()}>
            {dispatch.isPending ? <Spinner size={12} className="animate-spin" /> : <Play size={12} />}
            Run in GitHub Actions
          </Button>
        )}
      </div>
      <p className="text-[13px] text-faint">{hint}</p>
    </div>
  );
}

function Changes({ taskId, data, isAgent }: { taskId: string; data: TaskCode; isAgent: boolean }) {
  const code = data.code!;
  const cmp = data.compare;
  const pr = data.pr;
  const dispatch = useDispatch(taskId);
  const files = cmp?.files ?? [];
  const running = code.runner === "actions" && !pr && !!code.dispatchedAt;

  const copyBranch = async () => {
    try {
      await navigator.clipboard.writeText(code.branch);
      toast.success("Branch name copied");
    } catch {
      toast.info(code.branch);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-[13px] font-semibold text-muted">Changes</h3>
        {cmp && files.length > 0 && (
          <span className="tabular-nums text-[12px] text-faint">
            <span className="text-diff-add-ink">+{cmp.additions}</span> <span className="text-diff-del-ink">−{cmp.deletions}</span> · {files.length}{" "}
            {files.length === 1 ? "file" : "files"}
          </span>
        )}
      </div>

      {/* Where the work is: the repository, the task's branch, how far along it is. */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-faint">
        <GithubLogo size={14} className="text-muted" />
        <a href={`https://github.com/${code.repo}`} target="_blank" rel="noreferrer" className="text-ink-2 transition-colors hover:text-ink">
          {code.repo}
        </a>
        <button
          type="button"
          onClick={copyBranch}
          aria-label={`Copy branch name ${code.branch}`}
          className="group inline-flex max-w-full items-center gap-1 rounded-[6px] bg-hover-soft px-1.5 py-0.5 font-code text-[12px] text-ink-2 transition-colors hover:bg-hover"
        >
          <span className="truncate">{code.branch}</span>
          <Copy size={11} className="shrink-0 opacity-0 transition-opacity group-hover:opacity-60" />
        </button>
        <span>
          {cmp ? `${cmp.ahead} ${cmp.ahead === 1 ? "commit" : "commits"} ahead of ${code.base}` : `from ${code.base}`}
        </span>
      </div>

      {data.problem && <p className="text-[13px] text-warn-ink">{data.problem}</p>}

      {pr ? (
        <PullRequest taskId={taskId} pr={pr} isAgent={isAgent} />
      ) : running ? (
        <p className="inline-flex items-center gap-2 text-[13px] text-accent-ink">
          <LiveDot className="size-1.5" />
          Running in GitHub Actions
          <a href={`https://github.com/${code.repo}/actions`} target="_blank" rel="noreferrer" className="text-faint underline-offset-2 hover:underline">
            View run
          </a>
        </p>
      ) : (
        data.repo?.actionsRunner &&
        code.prState !== "merged" && (
          <div>
            <Button variant="ghost" size="sm" className="-ml-2 text-accent-ink" disabled={dispatch.isPending} onClick={() => dispatch.mutate()}>
              {dispatch.isPending ? <Spinner size={12} className="animate-spin" /> : <Play size={12} />}
              Run in GitHub Actions
            </Button>
          </div>
        )
      )}

      {!cmp ? (
        <p className="text-faint">{isAgent ? "Nothing pushed yet. Changes show here as soon as the agent pushes to this branch." : "Nothing pushed to this branch yet."}</p>
      ) : files.length === 0 ? (
        <p className="text-faint">The branch has no changes against {code.base}.</p>
      ) : (
        <div className="-mx-2 flex flex-col">
          {files.map((f) => (
            <FileDiff key={f.filename} file={f} startOpen={files.length <= 3} />
          ))}
          {files.length >= 100 && (
            <a href={cmp.url} target="_blank" rel="noreferrer" className="px-2 pt-2 text-[13px] text-faint hover:text-ink">
              More files on GitHub
            </a>
          )}
        </div>
      )}
    </div>
  );
}

const PR_STATE: Record<string, { label: string; className: string }> = {
  open: { label: "Open", className: "bg-success-soft text-success-ink" },
  draft: { label: "Draft", className: "bg-hover text-muted" },
  merged: { label: "Merged", className: "bg-accent-soft text-accent-ink" },
  closed: { label: "Closed", className: "bg-diff-del text-diff-del-ink" },
};

function PullRequest({ taskId, pr, isAgent }: { taskId: string; pr: NonNullable<TaskCode["pr"]>; isAgent: boolean }) {
  const state = PR_STATE[pr.state] ?? PR_STATE.open;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex min-w-0 items-center gap-2">
        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", state.className)}>{state.label}</span>
        <a href={pr.url} target="_blank" rel="noreferrer" className="min-w-0 truncate transition-colors hover:text-accent-ink">
          <span className="tabular-nums text-faint">#{pr.number}</span> {pr.title}
        </a>
      </div>
      {pr.checks.length > 0 && <Checks checks={pr.checks} />}
      {pr.reviews.length > 0 && <Reviews taskId={taskId} reviews={pr.reviews} canSend={isAgent && pr.state !== "merged"} />}
    </div>
  );
}

function checkTone(c: CodeCheck): "pass" | "fail" | "running" | "neutral" {
  if (c.status !== "completed") return "running";
  if (c.conclusion === "success") return "pass";
  if (["failure", "timed_out", "cancelled", "action_required"].includes(c.conclusion)) return "fail";
  return "neutral";
}

function Checks({ checks }: { checks: CodeCheck[] }) {
  const [open, setOpen] = useState(false);
  const tones = checks.map(checkTone);
  const failing = tones.filter((t) => t === "fail").length;
  const running = tones.filter((t) => t === "running").length;
  const passed = tones.filter((t) => t === "pass").length;
  const summary = failing
    ? `${failing} ${failing === 1 ? "check" : "checks"} failing`
    : running
      ? `${running} ${running === 1 ? "check" : "checks"} running`
      : `${passed === checks.length ? "All" : passed} ${checks.length === 1 ? "check" : "checks"} passed`;
  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={cn("-mx-2 flex items-center gap-2 rounded-[8px] px-2 py-1 text-left text-[13px] transition-colors hover:bg-hover-soft", failing ? "text-diff-del-ink" : running ? "text-accent-ink" : "text-success-ink")}
      >
        <ToneIcon tone={failing ? "fail" : running ? "running" : "pass"} />
        {summary}
        <CaretRight size={12} className={cn("ml-auto text-faint transition-transform duration-200", open && "rotate-90")} />
      </button>
      <Collapse open={open}>
        <div className="flex flex-col pb-1 pt-0.5">
          {checks.map((c, i) => (
            <a key={c.name + i} href={c.url} target="_blank" rel="noreferrer" className="-mx-2 flex items-center gap-2 rounded-[8px] px-2 py-1 text-[13px] text-ink-2 transition-colors hover:bg-hover-soft">
              <ToneIcon tone={checkTone(c)} />
              <span className="truncate">{c.name}</span>
              <span className="ml-auto shrink-0 text-[12px] text-faint">{c.status === "completed" ? c.conclusion.replace("_", " ") : c.status.replace("_", " ")}</span>
            </a>
          ))}
        </div>
      </Collapse>
    </div>
  );
}

function ToneIcon({ tone }: { tone: ReturnType<typeof checkTone> }) {
  if (tone === "pass") return <Check size={13} weight="bold" className="shrink-0 text-success" />;
  if (tone === "fail") return <X size={13} weight="bold" className="shrink-0 text-diff-del-ink" />;
  if (tone === "running") return <LiveDot className="mx-[3px] size-1.5 shrink-0" />;
  return <span className="mx-[4px] size-1.5 shrink-0 rounded-full bg-ghost" />;
}

function Reviews({ taskId, reviews, canSend }: { taskId: string; reviews: ReviewComment[]; canSend: boolean }) {
  const send = useSendFeedback(taskId);
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[12px] text-faint">Review</span>
        {canSend && reviews.length > 1 && (
          <Button variant="ghost" size="sm" className="-mr-2 text-accent-ink" disabled={send.isPending} onClick={() => send.mutate([])}>
            Send all to the agent
          </Button>
        )}
      </div>
      {reviews.map((r) => (
        <div key={r.id} className="group -mx-2 flex flex-col gap-0.5 rounded-[10px] px-2 py-1.5 transition-colors hover:bg-hover-soft">
          <div className="flex items-center gap-1.5 text-[12px]">
            <span className="font-semibold text-ink">{r.author}</span>
            {r.state === "changes_requested" && <span className="text-diff-del-ink">asked for changes</span>}
            {r.state === "approved" && <span className="text-success-ink">approved</span>}
            {r.path && (
              <a href={r.url} target="_blank" rel="noreferrer" className="truncate font-code text-[11px] text-faint hover:text-ink">
                {r.path}
                {r.line ? `:${r.line}` : ""}
              </a>
            )}
            <span className="shrink-0 text-faint">{formatDistanceToNowStrict(new Date(r.at), { addSuffix: true })}</span>
            {canSend && (
              <button
                type="button"
                disabled={send.isPending}
                onClick={() => send.mutate([r.id])}
                className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-[6px] px-1.5 py-0.5 text-[12px] text-accent-ink opacity-0 transition-opacity hover:bg-accent-soft focus-visible:opacity-100 group-hover:opacity-100 max-sm:opacity-100"
              >
                <ArrowUp size={11} />
                Send to agent
              </button>
            )}
          </div>
          {r.body && <p className="whitespace-pre-wrap text-body">{r.body}</p>}
        </div>
      ))}
    </div>
  );
}

// ---------- Diffs ----------

type Line = { kind: "hunk" | "add" | "del" | "ctx"; text: string; old?: number; new?: number };

/** Reads a unified diff's hunks into numbered lines. */
function parsePatch(patch: string): Line[] {
  const out: Line[] = [];
  let o = 0;
  let n = 0;
  // A patch ending in a newline would otherwise add an empty last line.
  for (const raw of patch.replace(/\n$/, "").split("\n")) {
    if (raw.startsWith("@@")) {
      const m = /^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/.exec(raw);
      if (m) {
        o = Number(m[1]);
        n = Number(m[2]);
      }
      out.push({ kind: "hunk", text: m?.[3]?.trim() || raw });
    } else if (raw.startsWith("+")) {
      out.push({ kind: "add", text: raw.slice(1), new: n++ });
    } else if (raw.startsWith("-")) {
      out.push({ kind: "del", text: raw.slice(1), old: o++ });
    } else if (raw.startsWith("\\")) {
      continue; // "\ No newline at end of file"
    } else {
      out.push({ kind: "ctx", text: raw.slice(1), old: o++, new: n++ });
    }
  }
  return out;
}

const STATUS_LABEL: Record<string, string> = { added: "New", removed: "Deleted", renamed: "Renamed", copied: "Copied" };

function FileDiff({ file, startOpen }: { file: FileChange; startOpen: boolean }) {
  const lines = useMemo(() => (file.patch ? parsePatch(file.patch) : []), [file.patch]);
  const [open, setOpen] = useState(startOpen && lines.length <= 400);
  const dir = file.filename.includes("/") ? file.filename.slice(0, file.filename.lastIndexOf("/") + 1) : "";
  const name = file.filename.slice(dir.length);
  const total = file.additions + file.deletions;
  // GitHub sends no patch and no line counts for images and other binary files.
  const binary = !file.patch && total === 0 && file.status !== "renamed";
  return (
    <div className="flex flex-col">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-w-0 items-center gap-2 rounded-[8px] px-2 py-1.5 text-left transition-colors hover:bg-hover-soft"
      >
        <CaretRight size={12} className={cn("shrink-0 text-faint transition-transform duration-200", open && "rotate-90")} />
        <span className="min-w-0 truncate font-code text-[12.5px]">
          <span className="text-faint">{dir}</span>
          <span className="text-ink">{name}</span>
        </span>
        {STATUS_LABEL[file.status] && <span className="shrink-0 text-[11px] text-faint">{STATUS_LABEL[file.status]}</span>}
        {binary ? (
          <span className="ml-auto shrink-0 text-[12px] text-faint">Binary</span>
        ) : (
          <span className="ml-auto flex shrink-0 items-center gap-2 tabular-nums text-[12px]">
            <span className="text-diff-add-ink">+{file.additions}</span>
            <span className="text-diff-del-ink">−{file.deletions}</span>
            <Bar add={file.additions} del={file.deletions} total={total} />
          </span>
        )}
      </button>
      <Collapse open={open}>
        {lines.length === 0 ? (
          <p className="px-9 pb-2 text-[13px] text-faint">{file.status === "renamed" && !total ? `Renamed from ${file.previousFilename}.` : binary ? "A binary file. Open it on GitHub to see it." : "Too large to show here. Open it on GitHub."}</p>
        ) : (
          <div className="mb-2 ml-2 overflow-x-auto rounded-[10px] bg-hover-soft py-1">
            <table className="w-full border-collapse font-code text-[12px] leading-[20px]">
              <tbody>
                {lines.map((l, i) =>
                  l.kind === "hunk" ? (
                    <tr key={i}>
                      <td colSpan={3} className="select-none px-3 py-0.5 text-faint">
                        {l.text}
                      </td>
                    </tr>
                  ) : (
                    <tr key={i} className={l.kind === "add" ? "bg-diff-add" : l.kind === "del" ? "bg-diff-del" : undefined}>
                      <td className="w-[1%] select-none whitespace-nowrap pl-3 pr-1.5 text-right tabular-nums text-ghost">{l.old ?? ""}</td>
                      <td className="w-[1%] select-none whitespace-nowrap px-1.5 text-right tabular-nums text-ghost">{l.new ?? ""}</td>
                      <td className="whitespace-pre pr-4 text-ink-2">
                        <span aria-hidden className={cn("inline-block w-4 select-none", l.kind === "add" ? "text-diff-add-ink" : l.kind === "del" ? "text-diff-del-ink" : "text-transparent")}>
                          {l.kind === "add" ? "+" : l.kind === "del" ? "−" : " "}
                        </span>
                        <span className="sr-only">{l.kind === "add" ? "Added: " : l.kind === "del" ? "Removed: " : ""}</span>
                        {l.text}
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </Collapse>
    </div>
  );
}

/** GitHub's five little squares: how much of the file's change is added vs removed. */
function Bar({ add, del, total }: { add: number; del: number; total: number }) {
  const g = total ? Math.round((add / total) * 5) : 0;
  const r = total ? Math.min(5 - g, Math.round((del / total) * 5)) : 0;
  return (
    <span aria-hidden className="flex gap-[2px]">
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={cn("size-[7px] rounded-[2px]", i < g ? "bg-diff-add-ink" : i < g + r ? "bg-diff-del-ink" : "bg-hover")} />
      ))}
    </span>
  );
}

function Collapse({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: easeOut }}
          className="overflow-hidden"
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

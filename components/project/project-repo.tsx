"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { formatDistanceToNowStrict } from "date-fns";
import { toast } from "sonner";
import { ArrowRight, Check, Copy, GithubLogo, Globe, Lock, MagnifyingGlass, Spinner } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useGitHubRepos, useLinkRepo, useUnlinkRepo } from "@/hooks/api/use-code";
import type { GitHubRepo, ProjectRepoState } from "@/services";
import { cn } from "@/lib/utils";

/**
 * GitHub, inside a project's Connections: the repository its code tasks work
 * in. An admin links it from a searchable list, and can let tasks run in
 * GitHub Actions.
 */
export function RepoPanel({ projectId, state, admin, onDone }: { projectId: string; state: ProjectRepoState; admin: boolean; onDone: () => void }) {
  const [picking, setPicking] = useState(!state.repo);
  if (!state.installed) return <NotInstalled admin={admin} />;
  return (
    <AnimatePresence mode="wait" initial={false}>
      {picking && admin ? (
        <motion.div key="pick" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
          <RepoPicker
            projectId={projectId}
            state={state}
            onLinked={() => (state.repo ? setPicking(false) : onDone())}
            onCancel={state.repo ? () => setPicking(false) : undefined}
          />
        </motion.div>
      ) : (
        <motion.div key="linked" initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
          <Linked projectId={projectId} state={state} admin={admin} onChange={() => setPicking(true)} onUnlinked={onDone} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function NotInstalled({ admin }: { admin: boolean }) {
  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex flex-col gap-0.5">
        <p className="font-medium text-ink">GitHub isn&apos;t connected yet</p>
        <p className="text-muted">
          {admin
            ? "Connect it once for the workspace and choose which repositories Squircle can use. Then link one here."
            : "An admin connects GitHub for the workspace. Ask one of them, then a repository can be linked here."}
        </p>
      </div>
      {admin && (
        <Button asChild variant="accent" size="lg">
          <Link href="/settings/connections">
            Connect GitHub
            <ArrowRight size={13} />
          </Link>
        </Button>
      )}
    </div>
  );
}

/* ---------- Picking a repository ---------- */

function RepoPicker({ projectId, state, onLinked, onCancel }: { projectId: string; state: ProjectRepoState; onLinked: () => void; onCancel?: () => void }) {
  const repos = useGitHubRepos(true);
  const link = useLinkRepo(projectId);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const current = state.repo?.repo;

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = repos.data ?? [];
    if (!q) return list;
    // Names that start with the search first, then any other match.
    const name = (r: GitHubRepo) => r.fullName.slice(r.fullName.indexOf("/") + 1).toLowerCase();
    return list
      .filter((r) => r.fullName.toLowerCase().includes(q) || r.description?.toLowerCase().includes(q))
      .sort((a, b) => Number(name(b).startsWith(q)) - Number(name(a).startsWith(q)));
  }, [repos.data, query]);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const choose = (r: GitHubRepo) =>
    link.mutate(
      { repo: r.fullName, actionsRunner: state.repo?.actionsRunner ?? false, workflowFile: state.repo?.workflowFile },
      {
        onSuccess: () => {
          toast.success(`Linked ${r.fullName}`);
          onLinked();
        },
      },
    );

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(i + 1, matches.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && matches[active]) {
      e.preventDefault();
      choose(matches[active]);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <label className="flex h-9 items-center gap-2 rounded-[9px] bg-hover-soft px-3 transition-colors focus-within:bg-hover">
        <MagnifyingGlass size={14} className="shrink-0 text-faint" />
        <input
          autoFocus
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={`Search ${state.account ? `${state.account}'s ` : ""}repositories`}
          aria-label="Search repositories"
          role="combobox"
          aria-expanded
          aria-controls="repo-list"
          aria-activedescendant={matches[active] ? `repo-${active}` : undefined}
          className="min-w-0 flex-1 bg-transparent text-[16px] text-ink outline-none placeholder:text-faint sm:text-[13px]"
        />
        {repos.data && repos.data.length > 0 && <span className="shrink-0 text-[12px] tabular-nums text-faint">{matches.length}</span>}
      </label>

      <div ref={listRef} id="repo-list" role="listbox" aria-label="Repositories" className="-mx-2 flex h-[288px] flex-col overflow-y-auto px-0 py-1">
        {repos.isPending ? (
          <Rows />
        ) : repos.isError ? (
          <Empty title="Couldn't load your repositories" body="GitHub didn't answer. Try again in a moment." />
        ) : repos.data.length === 0 ? (
          <Empty title="Squircle can't use any repositories yet" body="Choose which ones it may use on GitHub, then come back." manageUrl={state.manageUrl} />
        ) : matches.length === 0 ? (
          <Empty title={`Nothing matches “${query.trim()}”`} body="If it isn't in the list, Squircle may not have access to it yet." manageUrl={state.manageUrl} />
        ) : (
          matches.map((r, i) => {
            const slash = r.fullName.indexOf("/");
            const on = r.fullName === current;
            const pending = link.isPending && link.variables?.repo === r.fullName;
            const pushed = r.pushedAt && !r.pushedAt.startsWith("0001") ? formatDistanceToNowStrict(new Date(r.pushedAt), { addSuffix: true }) : "";
            return (
              <button
                key={r.fullName}
                id={`repo-${i}`}
                data-index={i}
                type="button"
                role="option"
                aria-selected={i === active}
                tabIndex={-1}
                onMouseMove={() => setActive(i)}
                onClick={() => choose(r)}
                disabled={link.isPending}
                className={cn(
                  "flex min-h-12 shrink-0 items-center gap-3 rounded-[10px] px-2 py-1.5 text-left transition-colors disabled:cursor-default",
                  i === active && "bg-hover",
                )}
              >
                <span className="flex size-4 shrink-0 items-center justify-center text-faint">
                  {r.private ? <Lock size={14} aria-label="Private" /> : <Globe size={14} aria-label="Public" />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">
                    <span className="text-faint">{r.fullName.slice(0, slash + 1)}</span>
                    <span className="font-medium text-ink">{r.fullName.slice(slash + 1)}</span>
                  </span>
                  {r.description && <span className="truncate text-[12px] text-faint">{r.description}</span>}
                </span>
                <span className="flex shrink-0 items-center text-[12px] text-faint">
                  {pending ? (
                    <Spinner size={13} className="animate-spin" />
                  ) : on ? (
                    <span className="flex items-center gap-1 text-accent-ink">
                      <Check size={12} weight="bold" /> Linked
                    </span>
                  ) : (
                    pushed && <span className="max-sm:hidden">{pushed}</span>
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="flex min-h-7 items-center justify-between gap-3">
        {state.manageUrl ? (
          <a href={state.manageUrl} target="_blank" rel="noreferrer" className="text-[12px] text-faint transition-colors hover:text-ink-2">
            Missing a repository? Choose which ones Squircle can use ↗
          </a>
        ) : (
          <span />
        )}
        {onCancel && (
          <Button variant="quiet" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </div>
  );
}

function Rows() {
  return (
    <div className="flex flex-col gap-1" aria-label="Loading repositories">
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="flex h-12 items-center gap-3 px-2">
          <span className="size-4 animate-pulse rounded-full bg-hover-soft" />
          <span className="h-3 animate-pulse rounded-full bg-hover-soft" style={{ width: `${46 - i * 5}%` }} />
        </div>
      ))}
    </div>
  );
}

function Empty({ title, body, manageUrl }: { title: string; body: string; manageUrl?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-1 px-6 text-center">
      <p className="font-medium text-ink">{title}</p>
      <p className="max-w-[340px] text-muted">{body}</p>
      {manageUrl && (
        <Button asChild variant="soft" size="sm" className="mt-3">
          <a href={manageUrl} target="_blank" rel="noreferrer">
            <GithubLogo size={13} />
            Choose repositories on GitHub
          </a>
        </Button>
      )}
    </div>
  );
}

/* ---------- A linked repository ---------- */

function Linked({ projectId, state, admin, onChange, onUnlinked }: { projectId: string; state: ProjectRepoState; admin: boolean; onChange: () => void; onUnlinked: () => void }) {
  const repo = state.repo!;
  const link = useLinkRepo(projectId);
  const unlink = useUnlinkRepo(projectId);
  const slash = repo.repo.indexOf("/");

  const copyWorkflow = async () => {
    try {
      await navigator.clipboard.writeText(state.workflow);
      toast.success(`Copied. Save it in the repository as .github/workflows/${repo.workflowFile}`);
    } catch {
      toast.error("Couldn't copy. Try again.");
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex min-h-12 items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="mb-1 text-[12px] text-faint">Repository</span>
          <a href={`https://github.com/${repo.repo}`} target="_blank" rel="noreferrer" className="truncate hover:underline">
            <span className="text-muted">{repo.repo.slice(0, slash + 1)}</span>
            <span className="font-medium text-ink">{repo.repo.slice(slash + 1)}</span>
          </a>
          <span className="truncate text-[12px] text-faint">
            Task branches start from <span className="font-code text-ink-2">{repo.defaultBranch}</span>
          </span>
        </div>
        {admin && (
          <Button variant="ghost" size="sm" onClick={onChange}>
            Change
          </Button>
        )}
      </div>

      <div className="flex flex-col gap-3">
        <label className="flex items-start justify-between gap-4">
          <span className="flex flex-col gap-0.5">
            <span className="font-medium text-ink">Run in GitHub Actions</span>
            <span className="text-[12px] text-faint">
              Code tasks get a button to run Claude on their branch in GitHub, so nobody needs a laptop running an agent.
            </span>
          </span>
          <Switch
            checked={repo.actionsRunner}
            disabled={!admin || link.isPending}
            onCheckedChange={(on) => link.mutate({ repo: repo.repo, actionsRunner: on, workflowFile: repo.workflowFile })}
            aria-label="Run in GitHub Actions"
            className="mt-0.5"
          />
        </label>
        <AnimatePresence initial={false}>
          {repo.actionsRunner && (
            <motion.ol
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col gap-1 overflow-hidden text-ink-2"
            >
              <Step n={1}>
                <button type="button" onClick={copyWorkflow} className="inline-flex items-center gap-1 font-medium text-accent-ink hover:underline">
                  <Copy size={12} /> Copy the workflow
                </button>{" "}
                and save it as <span className="font-code text-[12px]">.github/workflows/{repo.workflowFile}</span>
              </Step>
              <Step n={2}>
                Add an <span className="font-code text-[12px]">ANTHROPIC_API_KEY</span> secret in the repository&apos;s{" "}
                <a href={`https://github.com/${repo.repo}/settings/secrets/actions`} target="_blank" rel="noreferrer" className="text-accent-ink hover:underline">
                  Actions settings ↗
                </a>
              </Step>
            </motion.ol>
          )}
        </AnimatePresence>
      </div>

      {admin && (
        <div className="flex justify-end">
          <Button variant="quiet" size="sm" disabled={unlink.isPending} onClick={() => unlink.mutate(undefined, { onSuccess: onUnlinked })}>
            Unlink repository
          </Button>
        </div>
      )}
    </div>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex items-baseline gap-2 rounded-[9px] bg-hover-soft px-3 py-2">
      <span className="w-3 shrink-0 text-[12px] tabular-nums text-faint">{n}</span>
      <span>{children}</span>
    </li>
  );
}

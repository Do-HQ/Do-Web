"use client";

import { type } from "@/components/ui/page";
import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import TextareaAutosize from "react-textarea-autosize";
import { ArrowRight } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { useDraft } from "@/lib/draft-store";
import { springLayout, springSoft } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { SubmitButton } from "./auth-ui";
import { useAccount, useCreateWorkspace, useUpdateProfile } from "@/hooks/api/use-auth";
import { knowledgeService } from "@/services";
import { safeNext } from "./pending";
import { FieldMessage, inputClass, TextField } from "./fields";

type Step = "name" | "workspace" | "org" | "goal";

const IDEAS = [
  "Launch the new site before the December sale",
  "Plan the team offsite in March",
  "Write and send the monthly newsletter",
];

const variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 28 }),
  center: { opacity: 1, x: 0, transition: springSoft },
  exit: (dir: number) => ({ opacity: 0, x: dir * -20, transition: { duration: 0.14 } }),
};

/**
 * After a first sign-in: your name and role; then, if you're starting a
 * workspace, its name, what the organization does (agents use it), and a
 * first goal. Steps already done are skipped. Someone who joined by invite
 * already has a workspace (its admins describe the organization), so they
 * only give their name and role.
 */
export function OnboardingFlow() {
  const account = useAccount();
  const router = useRouter();
  const nextPath = safeNext(useSearchParams().get("next"));
  // Worked out once, from the account as it was when onboarding opened: saving a
  // step updates the account, and that must not end or reshuffle the flow.
  const [steps, setSteps] = React.useState<Step[] | null>(null);
  if (account.data && !steps) {
    setSteps([
      ...(account.data.user.name ? [] : (["name"] as Step[])),
      ...(account.data.workspaces.length ? [] : (["workspace", "org", "goal"] as Step[])),
    ]);
  }
  const done = steps !== null && steps.length === 0;
  React.useEffect(() => {
    if (done) router.replace(nextPath ?? "/home");
  }, [done, nextPath, router]);
  if (account.error) return <p className="text-center text-faint">{account.error.message}</p>;
  if (!account.data || !steps || done) return <p className="text-center text-faint">Loading…</p>;
  return <Flow steps={steps} initialName={account.data.user.name} />;
}

function Flow({ steps: initialSteps, initialName }: { steps: Step[]; initialName: string }) {
  // Fixed when onboarding starts: saving a step refreshes the account, which must not reshuffle the steps.
  const [steps] = React.useState(initialSteps);
  const router = useRouter();
  const nextPath = safeNext(useSearchParams().get("next"));
  const setGoalDraft = useDraft((s) => s.setGoal);
  const [[index, dir], setIndex] = React.useState<[number, number]>([0, 1]);
  const [name, setName] = React.useState("");
  const [title, setTitle] = React.useState("");
  const [about, setAbout] = React.useState("");
  const [website, setWebsite] = React.useState("");
  const [orgError, setOrgError] = React.useState<string | null>(null);
  const [savingOrg, setSavingOrg] = React.useState(false);
  const [nameError, setNameError] = React.useState<string | null>(null);
  const [workspace, setWorkspace] = React.useState("");
  const [wsError, setWsError] = React.useState<string | null>(null);
  const [goal, setGoal] = React.useState("");
  const [goalError, setGoalError] = React.useState<string | null>(null);
  const saveName = useUpdateProfile();
  const createWs = useCreateWorkspace();
  const step = steps[index]!;
  const pending = saveName.isPending || createWs.isPending || savingOrg;

  const go = (to: number) => setIndex([to, to > index ? 1 : -1]);
  const finish = (to: string) => {
    router.replace(to);
    router.refresh();
  };

  const next = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === "name") {
      if (!name.trim()) return setNameError("Tell us what to call you.");
      saveName.mutate({ name: name.trim(), ...(title.trim() ? { title: title.trim() } : {}) }, {
        onSuccess: () => (index + 1 < steps.length ? go(index + 1) : finish(nextPath ?? "/home")),
        onError: (er) => setNameError(er.message),
      });
    } else if (step === "org") {
      // Both are optional; whatever is given goes into the workspace's Knowledge.
      const tasks: Promise<unknown>[] = [];
      if (about.trim()) tasks.push(knowledgeService.setProfile({ about: about.trim() }));
      if (website.trim()) tasks.push(knowledgeService.addLink(website.trim()));
      if (!tasks.length) return go(index + 1);
      setSavingOrg(true);
      setOrgError(null);
      Promise.all(tasks)
        .then(() => go(index + 1))
        .catch((er: Error) => setOrgError(er.message))
        .finally(() => setSavingOrg(false));
    } else if (step === "workspace") {
      if (!workspace.trim()) return setWsError("Give your workspace a name. You can change it later.");
      createWs.mutate(workspace.trim(), { onSuccess: () => go(index + 1), onError: (er) => setWsError(er.message) });
    } else {
      if (!goal.trim()) return setGoalError("Write one sentence about what you want done, or pick an idea below.");
      setGoalDraft(goal.trim());
      finish("/new");
    }
  };

  const first = (name || initialName).split(" ")[0];
  const titles: Record<Step, string> = {
    name: "What should we call you?",
    workspace: first ? `Welcome, ${first}. Name your workspace` : "Name your workspace",
    org: "Tell your agents about the organization",
    goal: "What do you want to get done first?",
  };
  const leads: Record<Step, string> = {
    name: "This is how teammates and agents will see you.",
    workspace: "Usually your team or company name. Everyone you invite will see it.",
    org: "Agents read this with every task, so their work sounds like you. You can add more, like a style guide or documents, in Settings → Knowledge.",
    goal: "One sentence is enough. Squircle will draft a plan you can change before anything starts.",
  };
  return (
    <div className="mx-auto w-full max-w-[420px]">
      {/* Progress */}
      <div className="mb-10 flex items-center gap-3">
        <div className="flex gap-1.5" aria-hidden>
          {steps.map((s, i) => (
            <motion.span
              key={s}
              layout
              transition={springLayout}
              className={cn("h-1.5 rounded-full", i <= index ? "bg-accent" : "bg-track")}
              style={{ width: i === index ? 28 : 8 }}
            />
          ))}
        </div>
        <span className="text-[12px] tabular-nums text-faint" aria-live="polite">
          Step {index + 1} of {steps.length}
        </span>
      </div>

      <form noValidate onSubmit={next}>
        <AnimatePresence mode="wait" custom={dir} initial={false}>
          <motion.div key={step} custom={dir} variants={variants} initial="enter" animate="center" exit="exit">
            <h1 className={`text-balance ${type.title}`}>
              {titles[step]}
            </h1>
            <p className={`mt-2 text-pretty ${type.lead}`}>{leads[step]}</p>

            <div className="mt-8">
              {step === "name" && (
                <TextField
                  id="name"
                  label="Your name"
                  name="name"
                  autoComplete="name"
                  placeholder="Ada Obi"
                  autoFocus
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (nameError) setNameError(null);
                  }}
                  error={nameError}
                />
              )}
              {step === "name" && (
                <div className="mt-4">
                  <TextField
                    id="title"
                    label="Your role (optional)"
                    name="organization-title"
                    autoComplete="organization-title"
                    placeholder="Head of Marketing"
                    value={title}
                    maxLength={80}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
              )}
              {step === "org" && (
                <div className="flex flex-col gap-4">
                  <div className="flex flex-col">
                    <label htmlFor="about" className="mb-1.5 text-[12px] font-medium text-ink-2">
                      What does your organization do?
                    </label>
                    <TextareaAutosize
                      id="about"
                      autoFocus
                      minRows={3}
                      maxRows={8}
                      maxLength={2000}
                      placeholder="We build commuter bikes to order in Lagos. Most customers are office workers who cycle to work."
                      value={about}
                      onChange={(e) => {
                        setAbout(e.target.value);
                        if (orgError) setOrgError(null);
                      }}
                      className={cn(inputClass, "h-auto resize-none py-2.5 leading-relaxed")}
                    />
                  </div>
                  <TextField
                    id="website"
                    label="Website (optional)"
                    name="url"
                    type="url"
                    inputMode="url"
                    autoComplete="url"
                    placeholder="yourcompany.com"
                    value={website}
                    onChange={(e) => {
                      setWebsite(e.target.value);
                      if (orgError) setOrgError(null);
                    }}
                    error={orgError}
                    hint="Squircle reads the page so agents know your products and tone."
                  />
                </div>
              )}
              {step === "workspace" && (
                <TextField
                  id="workspace"
                  label="Workspace name"
                  name="organization"
                  autoComplete="organization"
                  placeholder="Squircle HQ"
                  autoFocus
                  value={workspace}
                  onChange={(e) => {
                    setWorkspace(e.target.value);
                    if (wsError) setWsError(null);
                  }}
                  error={wsError}
                  hint="You can change this later in Settings."
                />
              )}
              {step === "goal" && (
                <div className="flex flex-col">
                  <label htmlFor="goal" className="mb-1.5 text-[12px] font-medium text-ink-2">
                    Your goal
                  </label>
                  <TextareaAutosize
                    id="goal"
                    autoFocus
                    minRows={2}
                    maxRows={6}
                    placeholder="Launch the new site before the December sale"
                    value={goal}
                    aria-invalid={goalError ? true : undefined}
                    aria-describedby="goal-msg"
                    onChange={(e) => {
                      setGoal(e.target.value);
                      if (goalError) setGoalError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        e.currentTarget.form?.requestSubmit();
                      }
                    }}
                    className={cn(inputClass, "h-auto resize-none py-2.5 leading-relaxed")}
                  />
                  <FieldMessage id="goal-msg" error={goalError} />
                  <div className="mt-5 text-[12px] text-faint">Ideas</div>
                  <div className="mt-1.5 flex flex-col items-start">
                    {IDEAS.map((idea) => (
                      <button
                        key={idea}
                        type="button"
                        onClick={() => {
                          setGoal(idea);
                          setGoalError(null);
                        }}
                        className={cn(
                          "-mx-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors hover:bg-hover",
                          goal === idea ? "text-ink" : "text-muted",
                        )}
                      >
                        {idea}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="mt-10 flex flex-col-reverse gap-2 sm:flex-row sm:items-center">
          {/* Saved steps can't be undone here, so there is no Back; change names later in Settings. */}
          <span className="hidden sm:block" />
          <div className="flex flex-col-reverse gap-2 sm:ml-auto sm:flex-row">
            {step === "goal" && (
              <Button variant="ghost" size="lg" className="h-10" onClick={() => finish(nextPath ?? "/home")} disabled={pending}>
                Skip to Home
              </Button>
            )}
            {step === "org" && (
              <Button variant="ghost" size="lg" className="h-10" onClick={() => go(index + 1)} disabled={pending}>
                Skip for now
              </Button>
            )}
            <SubmitButton pending={pending} pendingLabel="Saving" className="sm:w-auto sm:px-5">
              {step !== "goal" && "Continue"}
              {step === "goal" && (
                <>
                  Make a plan <ArrowRight size={14} />
                </>
              )}
            </SubmitButton>
          </div>
        </div>
      </form>
    </div>
  );
}

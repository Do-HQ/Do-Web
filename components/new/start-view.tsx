"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import TextareaAutosize from "react-textarea-autosize";
import { type } from "@/components/ui/page";
import { dueToISO, useDraft } from "@/lib/draft-store";
import { useCreateProject, useProjects } from "@/hooks/api/use-projects";
import { COLOR_OPTIONS } from "@/lib/project-colors";
import { rise, stagger } from "@/lib/motion";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar, formatDue, parseDue } from "@/components/ui/calendar";
import { useAccount } from "@/hooks/api/use-auth";
import { SimpleStart } from "./simple-start";

const STARTERS: Record<string, string> = {
  "Launch a product": "Launch our new product to existing customers next month, with a landing page, an announcement email and a short demo video.",
  "Plan an event": "Plan a team offsite for 12 people in January: pick dates, book a venue and put together a simple agenda.",
  "Hire for a role": "Hire a product designer by the end of Q1: write the job post, screen applicants and run interviews.",
  "Run a campaign": "Run a 4-week newsletter signup campaign with social posts, a landing page and a weekly results summary.",
};

export function StartView() {
  // Simple mode (no AI) starts from a name, dates and your own breakdown.
  const nonAi = !!useAccount().data?.user.prefs?.nonAi;
  return nonAi ? <SimpleStart /> : <AiStart />;
}

function AiStart() {
  const router = useRouter();
  const { goal, setGoal, due, setDue } = useDraft();
  const [dueOpen, setDueOpen] = useState(false);
  const create = useCreateProject();
  const count = useProjects().projects.length;
  const go = () => goal.trim() && router.push("/new/plan");
  // A blank project: no plan, straight to its page.
  const blank = () =>
    create.mutate(
      { name: "Untitled project", due: dueToISO(due), color: COLOR_OPTIONS[count % COLOR_OPTIONS.length]!.hex },
      { onSuccess: ({ project }) => router.push(`/p/${project.id}`) },
    );

  return (
    <main className="flex flex-1 justify-center px-4 pb-16 pt-10 sm:px-6 sm:pt-20">
      <motion.div variants={stagger(0.07)} initial="hidden" animate="show" className="flex w-full max-w-[640px] flex-col gap-4">
        <motion.label variants={rise} htmlFor="goal" className={type.title}>
          What do you want to get done?
        </motion.label>
        <motion.div variants={rise}>
          <TextareaAutosize
            id="goal"
            autoFocus
            minRows={2}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) go();
            }}
            placeholder="Describe it the way you'd tell a friend…"
            className="w-full resize-none bg-transparent text-[15px] leading-relaxed text-body outline-none"
          />
        </motion.div>

        <motion.div variants={rise} className="-ml-2.5 flex flex-wrap items-center gap-0.5">
          <Popover open={dueOpen} onOpenChange={setDueOpen}>
            <PopoverTrigger asChild>
              <Button variant="ghost">
                {due ? `By ${due}` : "Add a date"}
              </Button>
            </PopoverTrigger>
            <PopoverContent>
              <Calendar
                value={parseDue(due)}
                onChange={(d) => {
                  setDue(formatDue(d));
                  setDueOpen(false);
                }}
              />
            </PopoverContent>
          </Popover>

          <span className="hidden flex-1 sm:block" />
          <Button variant="accent" size="lg" onClick={go} disabled={!goal.trim()} className="max-sm:mt-2 max-sm:w-full">
            Draft my plan
          </Button>
        </motion.div>

        <motion.div variants={rise} className="-ml-2.5 mt-4 flex flex-wrap items-center gap-0.5 text-faint sm:mt-8">
          <span className="px-2.5">Or start from</span>
          {Object.entries(STARTERS).map(([label, text]) => (
            <Button key={label} variant="ghost" onClick={() => setGoal(text)}>
              {label}
            </Button>
          ))}
          <Button variant="quiet" onClick={blank} disabled={create.isPending}>
            {create.isPending ? "Creating…" : "Blank project"}
          </Button>
        </motion.div>

        <motion.p variants={rise} className="text-[12px] text-faint">
          Agents always check with a person before anything goes live.
        </motion.p>
      </motion.div>
    </main>
  );
}

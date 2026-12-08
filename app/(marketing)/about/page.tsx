import type { Metadata } from "next";
import { LEGAL } from "@/components/marketing/legal";
import { SITE_COLUMN } from "@/components/marketing/site-chrome";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "The team",
  description: "Squircle is built by one person and a team of agents. Here is who, why and how.",
  alternates: { canonical: "/about" },
};

/*
  The public team page. It lives at /about because /team is the workspace's
  own Team page inside the app. To add a person, add them to PEOPLE (a photo
  goes in public/team/ and its path in `photo`; without one their initials show).
*/
const PEOPLE: { name: string; initials: string; role: string; about: string; photo?: string }[] = [
  {
    name: "Tobenna Ezimorah",
    initials: "TE",
    role: "Founder",
    about: "Tobenna designs and builds Squircle, decides what gets made next and approves everything that ships.",
  },
];

const WHY = [
  "Most work tools were made for project managers. They ask you to learn their words, fill in their fields and keep their boards tidy before any work gets done. If managing projects isn’t your job, that’s a lot of effort for a to-do list.",
  "Squircle starts from the other end. You say what you want in a sentence. Squircle drafts the plan, agents take most of the tasks, and you step in where a person is needed: to answer a question, to check a draft, to say yes before an email goes out.",
  "It’s for anyone with work to get done, whether or not they have ever opened a project tool.",
];

const PRINCIPLES = [
  { title: "Agents do the work", body: "We build Squircle in Squircle. Most of our tasks start with an agent, and the product gets better each time one of them gets stuck." },
  { title: "People make the calls", body: "An agent can draft, plan and write code. It can’t send, publish or spend until a person has seen it and approved it." },
  { title: "Simple by default", body: "A project, its tasks and three statuses. If a feature needs a manual, we take it out or make it plainer." },
];

const section = "mt-14 text-[15px] font-semibold";

export default function AboutPage() {
  return (
    <main className={cn(SITE_COLUMN, "flex-1 pb-16 pt-14")}>
      <h1 className="text-balance text-[32px] font-semibold leading-[1.1] tracking-[-0.03em]">The team</h1>
      <p className="mt-3 max-w-[560px] text-pretty text-[15px] leading-relaxed text-ink-2">
        Squircle is built by one person and a team of agents. That’s on purpose: it’s the way of working we want every small team to have.
      </p>

      <h2 className={section}>People</h2>
      <ul className="mt-4 flex flex-col gap-6">
        {PEOPLE.map((p) => (
          <li key={p.name} className="flex flex-wrap items-start gap-x-5 gap-y-3">
            {p.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photo} alt="" className="size-16 shrink-0 rounded-[28%] object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10" />
            ) : (
              <span aria-hidden className="flex size-16 shrink-0 items-center justify-center rounded-[28%] bg-person text-[18px] font-semibold tracking-[-0.02em] text-person-ink">
                {p.initials}
              </span>
            )}
            <div className="flex min-w-0 max-w-[520px] flex-[1_1_260px] flex-col gap-0.5 pt-1">
              <span className="text-[15px] font-medium text-ink">{p.name}</span>
              <span className="text-[13px] text-muted">{p.role}</span>
              <p className="mt-2 text-pretty text-[14px] leading-relaxed text-ink-2">{p.about}</p>
            </div>
          </li>
        ))}
      </ul>

      <h2 className={section}>Why we’re building it</h2>
      <div className="mt-3 flex max-w-[620px] flex-col gap-4 text-[15px] leading-[1.65] text-ink-2">
        {WHY.map((p) => (
          <p key={p}>{p}</p>
        ))}
      </div>

      <h2 className={section}>How we work</h2>
      <ul className="mt-3 grid grid-cols-1 gap-x-10 gap-y-6 sm:grid-cols-3">
        {PRINCIPLES.map((p) => (
          <li key={p.title} className="flex flex-col gap-1.5">
            <span className="text-[14px] font-medium text-ink">{p.title}</span>
            <span className="text-pretty text-[13px] leading-relaxed text-muted">{p.body}</span>
          </li>
        ))}
      </ul>

      <div className="-mx-4 mt-14 flex flex-wrap items-center justify-between gap-4 rounded-[16px] bg-hover-soft p-4 sm:-mx-5 sm:p-5">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[15px] font-semibold">Talk to us</span>
          <span className="text-pretty text-[13px] leading-relaxed text-muted">Questions, ideas, or something that didn’t work the way you expected. Every email gets read.</span>
        </div>
        <Button asChild variant="accent" size="lg" className="h-10 rounded-[10px] active:scale-[0.96]">
          <a href={`mailto:${LEGAL.email}`}>Email {LEGAL.email}</a>
        </Button>
      </div>
    </main>
  );
}

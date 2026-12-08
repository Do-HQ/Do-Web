import type { Metadata } from "next";
import { LEGAL } from "@/components/marketing/legal";
import { SITE_COLUMN } from "@/components/marketing/site-chrome";
import { AgentGlyph } from "@/components/ui/identity";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "The team",
  description: "The people and agents who make Squircle, why it exists and how we work.",
  alternates: { canonical: "/about" },
};

/*
  The public team page. It lives at /about because /team is the workspace's
  own Team page inside the app. To add a person, add them to PEOPLE (a photo
  goes in public/team/ and its path in `photo`; without one their initials show).
*/
const PEOPLE: { name: string; initials: string; role: string; photo?: string }[] = [{ name: "Tobenna Ezimorah", initials: "TE", role: "Founder" }];

/** The agents we work with every day, by what they do. */
const AGENTS = [
  { name: "Writing agent", role: "Drafts, emails and docs" },
  { name: "Research agent", role: "Finds out and sums up" },
  { name: "Coding agent", role: "Opens pull requests" },
];

const WHY = [
  "Most work tools were made for project managers. They ask you to learn their words, fill in their fields and keep their boards tidy before any work gets done.",
  "Squircle starts from the other end. You say what you want in a sentence. Squircle drafts the plan, agents take most of the tasks, and you step in where a person is needed: to answer a question, to check a draft, to say yes before an email goes out.",
];

const PRINCIPLES = [
  { title: "Agents do the work", body: "We build Squircle in Squircle. Most of our tasks start with an agent, and the product gets better each time one of them gets stuck." },
  { title: "People make the calls", body: "An agent can draft, plan and write code. It can’t send, publish or spend until a person has seen it and approved it." },
  { title: "Simple by default", body: "A project, its tasks and three statuses. If a feature needs a manual, we take it out or make it plainer." },
];

const h2 = "text-balance text-[24px] font-semibold leading-[1.15] tracking-[-0.025em]";
const lead = "text-pretty text-[15px] leading-[1.65] text-ink-2";
/** A heading on the left and what it introduces on the right; stacked on a phone. */
const split = "grid grid-cols-1 gap-x-10 gap-y-4 md:grid-cols-2";
const tile = "flex aspect-square w-full items-center justify-center rounded-[16px]";

export default function AboutPage() {
  return (
    <main className={cn(SITE_COLUMN, "flex-1 pb-20 pt-14")}>
      <div className={split}>
        <h1 className="text-balance text-[32px] font-semibold leading-[1.1] tracking-[-0.03em] sm:text-[40px]">The team behind Squircle</h1>
        <p className={cn(lead, "max-w-[460px] md:pt-2")}>
          We’re a small team of people and agents, making a place to work for anyone with things to get done, whether or not they have ever opened a project tool.
        </p>
      </div>

      <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-4 md:mt-16">
        {PEOPLE.map((p) => (
          <li key={p.name} className="flex flex-col">
            {p.photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={p.photo} alt="" className={cn(tile, "object-cover outline outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10")} />
            ) : (
              <span aria-hidden className={cn(tile, "bg-person text-[32px] font-semibold tracking-[-0.03em] text-person-ink")}>
                {p.initials}
              </span>
            )}
            <span className="mt-3 text-[14px] font-medium text-ink">{p.name}</span>
            <span className="text-[13px] text-muted">{p.role}</span>
          </li>
        ))}
        {AGENTS.map((a) => (
          <li key={a.name} className="flex flex-col">
            <span aria-hidden className={cn(tile, "bg-accent-soft text-accent-ink")}>
              <AgentGlyph size={40} />
            </span>
            <span className="mt-3 text-[14px] font-medium text-ink">{a.name}</span>
            <span className="text-[13px] text-muted">{a.role}</span>
          </li>
        ))}
      </ul>

      <section className={cn(split, "mt-20 md:mt-28")}>
        <h2 className={h2}>Why we’re building it</h2>
        <div className={cn(lead, "flex flex-col gap-4")}>
          {WHY.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      </section>

      <section className="mt-20 md:mt-28">
        <h2 className={h2}>How we work</h2>
        <ul className="mt-6 grid grid-cols-1 gap-x-10 gap-y-6 sm:grid-cols-3">
          {PRINCIPLES.map((p) => (
            <li key={p.title} className="flex flex-col gap-1.5">
              <span className="text-[15px] font-medium text-ink">{p.title}</span>
              <span className="text-pretty text-[14px] leading-relaxed text-ink-2">{p.body}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={cn(split, "mt-20 md:mt-28")}>
        <h2 className={h2}>Talk to us</h2>
        <p className={lead}>
          Questions, ideas, or something that didn’t work the way you expected: write to{" "}
          <a href={`mailto:${LEGAL.email}`} className="rounded-sm text-ink underline decoration-rule underline-offset-[3px] transition-colors duration-150 [overflow-wrap:anywhere] hover:decoration-ink">
            {LEGAL.email}
          </a>
          . Every email gets read.
        </p>
      </section>
    </main>
  );
}

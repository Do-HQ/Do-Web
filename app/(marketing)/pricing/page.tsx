import type { Metadata } from "next";
import Link from "next/link";
import { SITE_COLUMN } from "@/components/marketing/site-chrome";
import { Button } from "@/components/ui/button";
import { backend } from "@/lib/server/backend";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "Start free with your team. Pay when agents become part of how you work every day.",
  alternates: { canonical: "/pricing" },
};

type Plan = {
  id: string;
  name: string;
  price: number | null;
  currency: string;
  blurb: string;
};

/**
 * Shown when the server has no Stripe keys or can't be reached: the same four
 * plans and words as the backend, with no prices, so a number is never guessed.
 */
const PLANS_WITHOUT_PRICES: Plan[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    currency: "usd",
    blurb: "Try Squircle with your team.",
  },
  {
    id: "starter",
    name: "Starter",
    price: null,
    currency: "usd",
    blurb: "For small teams getting work done with agents.",
  },
  {
    id: "pro",
    name: "Pro",
    price: null,
    currency: "usd",
    blurb: "For teams that run agents every day.",
  },
  {
    id: "business",
    name: "Business",
    price: null,
    currency: "usd",
    blurb: "For larger teams with more projects and agents.",
  },
];

/** What a plan includes, as the API enforces it. -1 means no limit. */
type Limits = {
  runs: number;
  people: number;
  guests: number;
  projects: number;
  agents: number;
  storageBytes: number;
  moreTools: boolean;
  code: boolean;
};

const num = (n: number) =>
  n < 0 ? "Unlimited" : n === 0 ? false : n.toLocaleString("en-US");

/*
  The comparison table. The numbers come from the API (billing.PlanLimits in
  the backend), which is what stops a workspace at each one, so this page
  can't promise something the product doesn't do. The last three rows are in
  every plan and have no limit to read.

  The thinking behind the numbers: Squircle's own agents cost us model time, so
  agent runs separate the plans. Agents you connect yourself (Claude Code,
  Codex, Cursor) run on your own account, so every plan gets them.
*/
const ROWS: {
  label: string;
  note?: string;
  value: (l: Limits) => string | boolean;
}[] = [
  {
    label: "Agent runs a month",
    note: "One run is one job a Squircle agent finishes: a task step, a reply or a scheduled update.",
    value: (l) => num(l.runs),
  },
  { label: "People", value: (l) => num(l.people) },
  { label: "Guests", value: (l) => num(l.guests) },
  { label: "Projects", value: (l) => num(l.projects) },
  { label: "Squircle agents", value: (l) => num(l.agents) },
  {
    label: "File storage",
    value: (l) => `${Math.round(l.storageBytes / 2 ** 30)} GB`,
  },
  { label: "Microsoft 365 and Notion", value: (l) => l.moreTools },
  { label: "GitHub code work", value: (l) => l.code },
  { label: "Your own agents over MCP", value: () => true },
  { label: "Approvals in Needs you", value: () => true },
  { label: "Slack and Google", value: () => true },
];

/**
 * The plans as Stripe has them, so this page always matches what people are
 * charged, and what each includes as the API enforces it.
 */
async function plans(): Promise<{
  list: Plan[];
  limits: Record<string, Limits> | null;
}> {
  try {
    const res = await backend<{
      enabled: boolean;
      plans: Plan[];
      limits?: Record<string, Limits>;
    }>("/v1/plans");
    return {
      list:
        res.enabled && res.plans.length > 1 ? res.plans : PLANS_WITHOUT_PRICES,
      limits: res.limits ?? null,
    };
  } catch {
    return { list: PLANS_WITHOUT_PRICES, limits: null };
  }
}

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    maximumFractionDigits: cents % 100 ? 2 : 0,
  }).format(cents / 100);

export default async function PricingPage() {
  const { list, limits } = await plans();
  return (
    <main className={cn(SITE_COLUMN, "flex-1 pb-16 pt-14")}>
      <h1 className="text-balance text-[32px] font-semibold leading-[1.1] tracking-[-0.03em]">
        Pricing
      </h1>
      <p className="mt-3 max-w-[520px] text-pretty text-[15px] leading-relaxed text-ink-2">
        Start free with your team. Pay when agents become part of how you work
        every day.
      </p>

      {/* The plans' text lines up with the heading; their fill reaches past it. */}
      <div className="-mx-4 mt-9 grid grid-cols-1 gap-1 sm:-mx-5 sm:grid-cols-2 lg:grid-cols-4">
        {list.map((p) => {
          const main = p.id === "pro";
          return (
            <section
              key={p.id}
              className={cn(
                "flex flex-col gap-3 rounded-[16px] p-4 sm:p-5",
                main && "bg-hover-soft",
              )}
            >
              <h2 className="text-[15px] font-semibold">{p.name}</h2>
              <p className="flex min-h-7 items-baseline gap-1.5 text-[28px] font-semibold leading-none tracking-[-0.03em] tabular-nums">
                {p.price === null ? (
                  <span className="text-[13px] font-normal leading-normal tracking-normal text-muted">
                    Price shown when you choose it
                  </span>
                ) : p.price === 0 ? (
                  money(0, p.currency)
                ) : (
                  <>
                    {money(p.price, p.currency)}
                    <span className="text-[13px] font-normal tracking-normal text-muted">
                      a month
                    </span>
                  </>
                )}
              </p>
              <p className="min-h-[42px] text-pretty text-[13px] leading-relaxed text-muted">
                {p.blurb}
              </p>
              <Button
                asChild
                variant={main ? "accent" : "soft"}
                size="lg"
                className="mt-auto h-10 rounded-[10px] active:scale-[0.96]"
              >
                <Link href="/sign-up">
                  {p.price === 0 ? "Start free" : `Choose ${p.name}`}
                </Link>
              </Button>
            </section>
          );
        })}
      </div>

      {limits && (
        <>
          <h2 className="mt-14 text-[15px] font-semibold">
            What each plan includes
          </h2>
          <div className="-mx-3 mt-2 overflow-x-auto">
            <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-[13px]">
              <thead>
                <tr className="text-[12px] text-muted">
                  <th scope="col" className="w-[32%] px-3 py-2.5 font-normal">
                    <span className="sr-only">What&apos;s included</span>
                  </th>
                  {list.map((p) => (
                    <th
                      key={p.id}
                      scope="col"
                      className="px-3 py-2.5 font-medium"
                    >
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.label} className="group">
                    <th
                      scope="row"
                      className="rounded-l-[8px] px-3 py-2.5 align-top font-normal text-ink transition-colors duration-150 group-hover:bg-hover-soft"
                    >
                      {row.label}
                      {row.note && (
                        <span className="mt-0.5 block max-w-[260px] text-pretty text-[12px] leading-normal text-muted">
                          {row.note}
                        </span>
                      )}
                    </th>
                    {list.map((p, i) => {
                      const l = limits[p.id];
                      const v = l ? row.value(l) : false;
                      return (
                        <td
                          key={p.id}
                          className={cn(
                            "px-3 py-2.5 align-top tabular-nums transition-colors duration-150 group-hover:bg-hover-soft",
                            i === list.length - 1 && "rounded-r-[8px]",
                            v === false ? "text-muted" : "text-ink-2",
                          )}
                        >
                          {v === true
                            ? "Included"
                            : v === false
                              ? "Not included"
                              : v}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      <p className="mt-8 max-w-[520px] text-pretty text-[13px] leading-relaxed text-muted">
        Every workspace starts on Free. An admin can move to a paid plan, change
        it or manage billing at any time from Settings.
      </p>
    </main>
  );
}

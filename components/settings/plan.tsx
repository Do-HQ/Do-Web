"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { motion } from "motion/react";
import { toast } from "sonner";
import { format, parseISO } from "date-fns";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AgentMark } from "@/components/ui/identity";
import { useUsage } from "@/hooks/api/use-usage";
import { useBilling, useBillingPortal, useChoosePlan, useSyncCheckout } from "@/hooks/api/use-billing";
import { Button } from "@/components/ui/button";
import type { Billing } from "@/services";
import { springSoft } from "@/lib/motion";
import { Row, Section, SettingsPage } from "./settings-ui";
import { SkeletonFields } from "@/components/ui/skeleton";
import { Empty } from "@/components/ui/empty";
import { ChartBar } from "@/components/ui/icons";

const font = "var(--font-geist-sans), system-ui, sans-serif";

const compact = (n: number) => new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 }).format(n);
const storage = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toFixed(1)} GB` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} MB` : n > 0 ? `${Math.max(1, Math.round(n / 1e3))} KB` : "Nothing yet";

/**
 * One thing the plan limits: how much is used, out of how much, and a thin
 * meter. The meter turns accent when it's full. A limit of -1 has no ceiling.
 */
function Allowance({ label, hint, used, limit, show = (n: number) => n.toLocaleString() }: { label: string; hint?: string; used: number; limit: number; show?: (n: number) => string }) {
  const unlimited = limit < 0;
  const none = limit === 0;
  const full = !unlimited && used >= limit;
  return (
    <Row label={label} hint={hint} inline>
      <span className="flex items-center gap-3">
        {!unlimited && !none && (
          <span aria-hidden className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-track sm:block">
            <span className="block h-full rounded-full transition-[width] duration-300 ease-out" style={{ width: `${Math.min(100, Math.max(used > 0 ? 3 : 0, (used / limit) * 100))}%`, background: full ? "var(--accent)" : "var(--ghost)" }} />
          </span>
        )}
        <span className={full && !none ? "tabular-nums text-accent-ink" : "tabular-nums text-muted"}>
          {none ? "Not included" : unlimited ? `${show(used)} · no limit` : `${show(used)} of ${show(limit)}`}
        </span>
      </span>
    </Row>
  );
}

/** Friendly name for the model the agents run on ("ollama/qwen2.5:3b" → "qwen2.5:3b, on this machine"). */
function modelLabel(model: string) {
  if (!model) return "Not set";
  const [provider, name] = model.includes("/") ? model.split("/", 2) : ["", model];
  if (provider === "ollama") return `${name}, running locally`;
  if (provider === "claude" || name.startsWith("claude")) return `Claude (${name})`;
  return name || model;
}

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase(), maximumFractionDigits: cents % 100 ? 2 : 0 }).format(cents / 100);

/** After Stripe Checkout sends people back (?checkout=<session>), record the plan at once. */
function useCheckoutReturn() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const sync = useSyncCheckout();
  const session = params.get("checkout");
  const { mutate } = sync;
  useEffect(() => {
    if (!session) return;
    mutate(session, {
      onSuccess: (r) => toast.info(r.billing.plan === "free" ? "Checkout didn't finish. You're still on Free." : "Thanks! Your new plan is active."),
      onError: (err) => toast.error(err.message),
    });
    router.replace(pathname, { scroll: false });
  }, [session, mutate, router, pathname]);
}

function CurrentPlan({ b }: { b: Billing | undefined }) {
  const portal = useBillingPortal();
  const plan = b?.plans.find((p) => p.id === b.billing.plan);
  const name = plan?.name ?? (b?.billing.plan ? b.billing.plan[0].toUpperCase() + b.billing.plan.slice(1) : "Free");
  const renews = b?.billing.renewsAt ? format(parseISO(b.billing.renewsAt), "MMMM d, yyyy") : null;
  let note = "Free while you try Squircle. There are no limits yet; the numbers below are real.";
  if (b && b.billing.plan !== "free") {
    note = b.billing.status === "past_due" ? "Your last payment didn't go through. Update your card to keep this plan." : b.billing.cancels && renews ? `Ends on ${renews}, then moves to Free.` : renews ? `Renews on ${renews}.` : "Active.";
  } else if (b && !b.enabled) {
    note = "Billing isn't set up on this Squircle server, so there are no limits or charges.";
  }
  return (
    <motion.div variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: springSoft } }} className="flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        <span className="text-[12px] font-medium text-faint">Current plan</span>
        <span className="text-[20px] font-semibold tracking-[-0.02em]">
          {name}
          {plan && plan.price > 0 && <span className="text-[14px] font-normal text-muted"> · {money(plan.price, plan.currency)} a month</span>}
        </span>
        <span className="text-muted">{note}</span>
      </div>
      {b?.canManage && b.hasCustomer && (
        <Button variant="soft" onClick={() => portal.mutate()} disabled={portal.isPending}>
          {portal.isPending ? "Opening…" : "Manage billing"}
        </Button>
      )}
    </motion.div>
  );
}

function Plans({ b }: { b: Billing }) {
  const choose = useChoosePlan();
  const current = b.billing.plan;
  const order = b.plans.map((p) => p.id);
  const subscribed = current !== "free";
  return (
    <Section
      title="Plans"
      hint={
        b.canManage
          ? subscribed
            ? "Switching is prorated on your next invoice. To go back to Free, cancel in Manage billing."
            : "Checkout happens on Stripe. You can cancel any time."
          : "Only workspace admins can change the plan."
      }
    >
      <div className="flex flex-col gap-1 pt-1">
        {b.plans.map((p) => {
          const isCurrent = p.id === current;
          const up = order.indexOf(p.id) > order.indexOf(current);
          return (
            <div key={p.id} className="flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 py-2">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="font-medium">
                  {p.name}
                  {isCurrent && <span className="ml-2 text-[12px] font-normal text-success-ink">Current</span>}
                </span>
                <span className="text-[12px] text-faint">{p.blurb}</span>
              </span>
              <span className="w-24 text-right text-muted tabular-nums">{p.price > 0 ? `${money(p.price, p.currency)}/mo` : "Free"}</span>
              <span className="flex w-28 justify-end">
                {b.canManage && !isCurrent && p.id !== "free" && (
                  <Button variant={up ? "accent" : "soft"} size="sm" onClick={() => choose.mutate(p.id)} disabled={choose.isPending}>
                    {choose.isPending && choose.variables === p.id ? "Opening…" : up ? "Upgrade" : "Switch"}
                  </Button>
                )}
              </span>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

export function PlanSettings() {
  useCheckoutReturn();
  const billing = useBilling().data;
  const { data, isPending, isError } = useUsage();
  const u = data?.usage;

  if (isPending || !u) {
    return (
      <SettingsPage title="Plan and usage" lead="What your agents did this month, and what your workspace holds.">
        {isError ? <p className="text-muted">Couldn&apos;t load usage. Try again in a moment.</p> : <SkeletonFields count={4} label="Loading usage" />}
      </SettingsPage>
    );
  }

  const monthStart = parseISO(`${u.month}-01`);
  const monthName = format(monthStart, "MMMM");
  const today = format(new Date(), "yyyy-MM-dd");
  const days = u.days.map((d) => ({ ...d, day: Number(d.date.slice(8)) }));
  const elapsed = Math.max(1, days.filter((d) => d.date <= today).length);
  const projected = Math.round((u.runs / elapsed) * days.length);
  const peak = Math.max(4, ...days.map((d) => d.runs));
  const byAgent = u.byAgent ?? []; // older servers send null when no agent ran
  const top = byAgent[0]?.runs || 1;
  const tokens = u.inputTokens + u.outputTokens;

  return (
    <SettingsPage title="Plan and usage" lead="What your agents did this month, and what your workspace holds. One run is one job an agent finishes: a task step, a reply or a scheduled update.">
      <CurrentPlan b={billing} />
      {billing?.enabled && billing.plans.length > 1 && <Plans b={billing} />}

      <Section
        title={`Agent runs in ${monthName}`}
        hint={u.runs > 0 ? `On pace for about ${projected.toLocaleString()} by the end of ${monthName}. Counts reset on the 1st.` : "No runs yet this month. They appear here as agents finish work."}
      >
        <div className="flex flex-wrap items-baseline gap-x-8 gap-y-2 pt-2 tabular-nums">
          <span>
            <span className="text-[28px] font-semibold tracking-[-0.025em]">{u.runs.toLocaleString()}</span>
            <span className="text-muted"> runs</span>
          </span>
          <span className="text-muted">{compact(tokens)} tokens</span>
          {u.failed > 0 && <span className="text-muted">{u.failed.toLocaleString()} didn&apos;t finish</span>}
        </div>
        <div className="mt-6 h-[180px] sm:h-[200px]" role="img" aria-label={`Daily agent runs for ${monthName}, ${u.runs.toLocaleString()} so far`}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={days} barCategoryGap="22%" margin={{ top: 4, right: 0, bottom: 0, left: 0 }}>
              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
                interval={0}
                tickFormatter={(d: number) => (d === 1 || d % 7 === 0 || d === days.length ? String(d) : "")}
                tick={{ fontSize: 11, fill: "var(--faint)", fontFamily: font }}
              />
              <YAxis hide domain={[0, peak]} />
              <Tooltip
                cursor={{ fill: "var(--hover-soft)", radius: 4 }}
                formatter={(v) => [`${Number(v).toLocaleString()} ${Number(v) === 1 ? "run" : "runs"}`, ""]}
                labelFormatter={(d) => `${format(monthStart, "MMM")} ${d}`}
                separator=""
                contentStyle={{ background: "var(--float)", border: 0, borderRadius: 10, fontSize: 12, boxShadow: "none", fontFamily: font, padding: "6px 10px" }}
                labelStyle={{ color: "var(--muted)" }}
                itemStyle={{ color: "var(--ink)", padding: 0 }}
              />
              <Bar dataKey="runs" radius={[4, 4, 2, 2]} minPointSize={3} animationDuration={700} animationEasing="ease-out">
                {days.map((d) => (
                  <Cell key={d.date} fill={d.date === today ? "var(--accent)" : d.date > today ? "var(--track)" : "var(--disabled)"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Section>

      <Section title="By agent">
        {byAgent.length === 0 ? (
          <Empty icon={ChartBar} title="No agent runs this month">
            Each agent&apos;s finished work and what it cost show up here as it happens.
          </Empty>
        ) : (
          <div className="flex flex-col gap-1 pt-1">
            {byAgent.map((a, i) => (
              <div key={a.agentId} className="grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 py-1 sm:grid-cols-[180px_minmax(0,1fr)_72px]">
                <span className="flex min-w-0 items-center gap-2.5">
                  <AgentMark size={16} agent={{ id: a.agentId, name: a.name }} />
                  <span className="truncate">{a.name}</span>
                </span>
                <span className="order-3 col-span-2 h-1.5 overflow-hidden rounded-full bg-track sm:order-none sm:col-span-1">
                  <motion.span
                    className="block h-full rounded-full"
                    style={{ background: i === 0 ? "var(--accent)" : "var(--ghost)" }}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.max(2, (a.runs / top) * 100)}%` }}
                    transition={{ type: "spring", stiffness: 160, damping: 28, delay: 0.08 * i }}
                  />
                </span>
                <span className="text-right text-muted tabular-nums" title={`${a.tokens.toLocaleString()} tokens`}>
                  {a.runs.toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>

      {data.limits && data.counts && (
        <Section title="Included in your plan" hint="When something is full you can't add more of it. Nothing you already have is taken away.">
          <Allowance label="Agent runs this month" hint="Jobs your Squircle agents finished. Agents you connect yourself don't count." used={data.counts.runs} limit={data.limits.runs} />
          <Allowance label="People" hint="Admins and members, counting open invites." used={data.counts.people + data.counts.invitedPeople} limit={data.limits.people} />
          <Allowance label="Guests" hint="Counting open invites." used={data.counts.guests + data.counts.invitedGuests} limit={data.limits.guests} />
          <Allowance label="Projects" hint="Archived projects don't count." used={data.counts.projects} limit={data.limits.projects} />
          <Allowance label="Squircle agents" used={data.counts.agents} limit={data.limits.agents} />
          <Allowance label="File storage" used={data.counts.storageBytes} limit={data.limits.storageBytes} show={storage} />
        </Section>
      )}

      <Section title="Workspace">
        <Row label="Members" hint="People who can sign in. Guests only see what's shared with them." inline>
          <span className="text-muted tabular-nums">
            {u.members.toLocaleString()}
            {u.guests > 0 && ` + ${u.guests.toLocaleString()} ${u.guests === 1 ? "guest" : "guests"}`}
          </span>
        </Row>
        <Row label="Projects" inline>
          <span className="text-muted tabular-nums">{u.projects.toLocaleString()}</span>
        </Row>
        <Row label="Files" hint="Removed files count for a week, until they're gone for good." inline>
          <span className="text-muted tabular-nums">
            {u.files.toLocaleString()} · {storage(u.storageBytes)}
          </span>
        </Row>
        <Row label="Agents run on" hint="Set by whoever runs your Squircle server." inline>
          <span className="text-muted">{modelLabel(data.model)}</span>
        </Row>
      </Section>
    </SettingsPage>
  );
}

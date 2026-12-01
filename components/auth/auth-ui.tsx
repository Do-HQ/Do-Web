"use client";

import { type } from "@/components/ui/page";
import * as React from "react";
import Link from "next/link";
import { AnimatePresence, motion, type HTMLMotionProps } from "motion/react";
import { BrandLogo } from "@/components/integrations/brand-logos";
import { Button } from "@/components/ui/button";
import { rise, stagger } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** Staggered entrance for an auth screen. Children use <AuthItem>. */
export function AuthStack({ className, ...props }: HTMLMotionProps<"div">) {
  return <motion.div variants={stagger(0.05)} initial="hidden" animate="show" className={cn("mx-auto flex w-full max-w-[360px] flex-col", className)} {...props} />;
}

export function AuthItem(props: HTMLMotionProps<"div">) {
  return <motion.div variants={rise} {...props} />;
}

export function AuthHeader({ title, lead, icon }: { title: React.ReactNode; lead?: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <AuthItem className="mb-8 flex flex-col">
      {icon && <div className="mb-5 flex text-accent">{icon}</div>}
      <h1 className={`text-balance ${type.title}`}>{title}</h1>
      {lead && <p className={`mt-2 text-pretty ${type.lead}`}>{lead}</p>}
    </AuthItem>
  );
}

/** Main action. Shows a short loading label while `pending`. */
export function SubmitButton({ pending, children, pendingLabel, className, ...props }: React.ComponentProps<typeof Button> & { pending?: boolean; pendingLabel: string }) {
  return (
    <Button type="submit" variant="accent" size="lg" aria-busy={pending || undefined} disabled={pending || props.disabled} className={cn("h-10 w-full", className)} {...props}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.span
          key={pending ? "pending" : "idle"}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15 }}
          className="inline-flex items-center gap-2"
        >
          {pending && <Dots />}
          {pending ? pendingLabel : children}
        </motion.span>
      </AnimatePresence>
    </Button>
  );
}

function Dots() {
  return (
    <span aria-hidden className="inline-flex gap-[3px]">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-1 rounded-full bg-current"
          animate={{ opacity: [0.25, 1, 0.25] }}
          transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </span>
  );
}

export function GoogleButton({ onClick, pending, label = "Continue with Google" }: { onClick: () => void; pending?: boolean; label?: string }) {
  return (
    <Button type="button" variant="soft" size="lg" onClick={onClick} disabled={pending} className="h-10 w-full gap-2">
      <BrandLogo brand="google" size={16} />
      {pending ? "Connecting…" : label}
    </Button>
  );
}

export function OrDivider() {
  return (
    <AuthItem aria-hidden className="my-5 text-center text-[12px] text-faint">
      or
    </AuthItem>
  );
}

export function TextLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} className={cn("rounded-sm font-medium text-ink-2 underline decoration-ghost underline-offset-[3px] transition-colors hover:text-ink hover:decoration-ink", className)}>
      {children}
    </Link>
  );
}

export function AuthFoot({ children }: { children: React.ReactNode }) {
  return <AuthItem className="mt-8 text-[13px] text-muted">{children}</AuthItem>;
}

/** Form-level message, e.g. "Google sign-in isn't connected yet." */
export function FormNote({ children }: { children: React.ReactNode }) {
  return (
    <AnimatePresence>
      {children ? (
        <motion.p
          role="status"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="overflow-hidden text-[12px] text-muted"
        >
          <span className="block pt-3">{children}</span>
        </motion.p>
      ) : null}
    </AnimatePresence>
  );
}

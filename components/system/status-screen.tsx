"use client";

import { motion } from "motion/react";
import { BrandLogo } from "@/components/marketing/logo";
import { type } from "@/components/ui/page";
import { cn } from "@/lib/utils";

/**
 * One calm, centered screen for the times something isn't there: a page that
 * doesn't exist, no connection, or an error. Same type scale and surfaces as
 * the app, with a small drawn illustration instead of a stock icon.
 */
export function StatusScreen({
  art,
  code,
  title,
  body,
  actions,
  footnote,
}: {
  art: React.ReactNode;
  code?: string;
  title: string;
  body: React.ReactNode;
  actions?: React.ReactNode;
  footnote?: React.ReactNode;
}) {
  const item = {
    hidden: { opacity: 0, y: 8 },
    show: { opacity: 1, y: 0, transition: { type: "spring" as const, stiffness: 300, damping: 32 } },
  };
  return (
    <div className="flex min-h-svh flex-col items-center bg-bg px-4">
      <header className="flex w-full justify-center pt-6">
        <BrandLogo size="md" />
      </header>
      <motion.main
        initial="hidden"
        animate="show"
        transition={{ staggerChildren: 0.06, delayChildren: 0.05 }}
        className="flex w-full max-w-[440px] flex-1 flex-col items-center justify-center pb-16 text-center"
      >
        <motion.div variants={item} className="mb-8">
          {art}
        </motion.div>
        {code && (
          <motion.span variants={item} className="mb-2 text-[12px] font-medium tracking-[0.08em] text-faint uppercase tabular-nums">
            {code}
          </motion.span>
        )}
        <motion.h1 variants={item} className={cn(type.title, "text-balance")}>
          {title}
        </motion.h1>
        <motion.p variants={item} className={cn(type.lead, "mt-2.5 text-pretty")}>
          {body}
        </motion.p>
        {actions && (
          <motion.div variants={item} className="mt-8 flex w-full flex-col-reverse items-center justify-center gap-2 sm:w-auto sm:flex-row">
            {actions}
          </motion.div>
        )}
        {footnote && (
          <motion.p variants={item} className="mt-6 text-[12px] text-faint">
            {footnote}
          </motion.p>
        )}
      </motion.main>
    </div>
  );
}

/* ---------- Illustrations: Squircle's own shape, drawn in line ---------- */

// The squircle from the logo, on a 120×120 grid.
const SQUIRCLE = "M60 14c32.5 0 46 13.5 46 46s-13.5 46-46 46-46-13.5-46-46 13.5-46 46-46z";
const draw = { hidden: { pathLength: 0, opacity: 0 }, show: { pathLength: 1, opacity: 1, transition: { duration: 1.1, ease: [0.22, 1, 0.36, 1] as const } } };

/** 404: the squircle with a piece missing, and that piece drifting nearby. */
export function LostArt() {
  return (
    <svg width="132" height="132" viewBox="0 0 120 120" fill="none" aria-hidden>
      <motion.path d={SQUIRCLE} stroke="var(--rule)" strokeWidth="1.5" strokeDasharray="4 6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} />
      <motion.path
        d="M60 14c32.5 0 46 13.5 46 46s-13.5 46-46 46-46-13.5-46-46"
        stroke="var(--ink)"
        strokeWidth="2.25"
        strokeLinecap="round"
        variants={draw}
        initial="hidden"
        animate="show"
      />
      {/* The missing corner, floating away. */}
      <motion.path
        d="M24 36c4.5-9 11.5-15 22-18.5"
        stroke="var(--accent)"
        strokeWidth="2.25"
        strokeLinecap="round"
        initial={{ opacity: 0, x: 0, y: 0, rotate: 0 }}
        animate={{ opacity: 1, x: -10, y: -12, rotate: -14 }}
        transition={{ delay: 0.7, type: "spring", stiffness: 60, damping: 12 }}
      />
      <motion.circle
        cx="60"
        cy="60"
        r="3"
        fill="var(--ink)"
        initial={{ scale: 0 }}
        animate={{ scale: [0, 1.2, 1] }}
        transition={{ delay: 0.9, duration: 0.4 }}
      />
    </svg>
  );
}

/** Offline: signal arcs inside the squircle; the outer ones have gone quiet. */
export function OfflineArt() {
  return (
    <svg width="132" height="132" viewBox="0 0 120 120" fill="none" aria-hidden>
      <motion.path d={SQUIRCLE} stroke="var(--ink)" strokeWidth="2.25" variants={draw} initial="hidden" animate="show" />
      <path d="M36 54c13-12 35-12 48 0" stroke="var(--rule)" strokeWidth="2.25" strokeLinecap="round" strokeDasharray="3 5" />
      <path d="M44 63c9-8 23-8 32 0" stroke="var(--rule)" strokeWidth="2.25" strokeLinecap="round" strokeDasharray="3 5" />
      <motion.path
        d="M52 72c4.5-4 11.5-4 16 0"
        stroke="var(--accent)"
        strokeWidth="2.25"
        strokeLinecap="round"
        animate={{ opacity: [1, 0.35, 1] }}
        transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
      />
      <circle cx="60" cy="81" r="3" fill="var(--accent)" />
    </svg>
  );
}

/** Something broke: the squircle, slightly off its axis, with a calm mark. */
export function ErrorArt() {
  return (
    <svg width="132" height="132" viewBox="0 0 120 120" fill="none" aria-hidden>
      <motion.g initial={{ rotate: 0 }} animate={{ rotate: -6 }} transition={{ delay: 0.5, type: "spring", stiffness: 80, damping: 10 }} style={{ originX: "60px", originY: "60px" }}>
        <motion.path d={SQUIRCLE} stroke="var(--ink)" strokeWidth="2.25" variants={draw} initial="hidden" animate="show" />
      </motion.g>
      <motion.path d="M60 40v24" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" variants={draw} initial="hidden" animate="show" />
      <circle cx="60" cy="76" r="3" fill="var(--accent)" />
    </svg>
  );
}

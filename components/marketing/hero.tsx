"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { ArrowRight } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { springSoft } from "@/lib/motion";
import { BrandLogo } from "./logo";

const SENSES = [
  {
    def: "to quickly square up a task, then circle back with updates.",
    eg: "let's squircle after standup and close this before lunch",
  },
  {
    def: "a compact working loop where alignment and execution happen in one flow.",
    eg: "we'll squircle this later, then ship by EOD",
  },
  {
    def: "(of agents) to do the work, then stop and ask before anything goes out.",
    eg: "the writer squircled the launch email; it's waiting on your approve",
  },
];

const item = {
  hidden: { opacity: 0, y: 10, filter: "blur(4px)" },
  show: { opacity: 1, y: 0, filter: "blur(0px)", transition: springSoft },
};

/**
 * The whole homepage: a dictionary entry, as on the original Squircle, and the
 * two doors in. Everything else lives in the app.
 */
export function Hero({ signedIn }: { signedIn: boolean }) {
  return (
    <section className="flex min-h-svh flex-col">
      <header className="flex justify-center px-4 pt-6">
        <BrandLogo size="lg" />
      </header>

      <div className="mx-auto flex w-full max-w-[640px] flex-1 items-center px-6 pb-16 sm:px-10">
        <motion.div
          initial="hidden"
          animate="show"
          transition={{ staggerChildren: 0.08, delayChildren: 0.1 }}
          className="w-full"
        >
          <motion.h1
            variants={item}
            className="text-[40px] font-semibold leading-none tracking-[-0.035em] sm:text-[32px]"
          >
            squircle
            <sup className="ml-1 align-super text-[13px] font-medium tracking-normal text-ink-2">
              1
            </sup>
          </motion.h1>

          <motion.div
            variants={item}
            className="mt-3 flex flex-col gap-0.5 text-[13px] text-muted"
          >
            <span>/ˈskwɝː.kəl/</span>
            <span>noun, verb (workplace slang)</span>
          </motion.div>

          <ol className="mt-6 flex flex-col gap-4">
            {SENSES.map((s, i) => (
              <motion.li key={s.def} variants={item} className="flex gap-3">
                <span className="w-4 shrink-0 pt-[3px] tabular-nums text-[13px] text-faint">
                  {i + 1}.
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-[15px] leading-relaxed text-ink">
                    {s.def}
                  </span>
                  <span className="text-[13px] text-muted">
                    &ldquo;{s.eg}&rdquo;
                  </span>
                </span>
              </motion.li>
            ))}
          </ol>

          <motion.div
            variants={item}
            className="mt-9 flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            {signedIn ? (
              <Button asChild variant="accent" size="lg" className="h-10 px-4">
                <Link href="/home">
                  Open Squircle
                  <ArrowRight size={14} />
                </Link>
              </Button>
            ) : (
              <>
                <Button
                  asChild
                  variant="accent"
                  size="lg"
                  className="h-10 px-4"
                >
                  <Link href="/sign-up">
                    Start squircling
                    <motion.span className="inline-flex" whileHover={{ x: 2 }}>
                      <ArrowRight size={14} />
                    </motion.span>
                  </Link>
                </Button>
                <Button asChild variant="soft" size="lg" className="h-10 px-4">
                  <Link href="/sign-in">Log in</Link>
                </Button>
              </>
            )}
          </motion.div>
        </motion.div>
      </div>

      <footer className="pb-6 text-center text-[12px] text-faint">
        © {new Date().getFullYear()} Squircle
      </footer>
    </section>
  );
}

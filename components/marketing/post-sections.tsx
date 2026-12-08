"use client";

import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { springLayout } from "@/lib/motion";
import { cn } from "@/lib/utils";

/** How far below the top of the window a heading counts as "being read". */
const READING_LINE = 120;

/**
 * "In this post": the post's sections, with the one you're reading marked.
 * The mark is the same soft fill as the header's, and it glides from section
 * to section as you scroll. A section is current from the moment its heading
 * passes the reading line until the next one does.
 */
export function PostSections({ sections }: { sections: { id: string; title: string }[] }) {
  const [current, setCurrent] = useState<string | undefined>(sections[0]?.id);

  useEffect(() => {
    let frame = 0;
    const find = () => {
      frame = 0;
      let id: string | undefined = sections[0]?.id;
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= READING_LINE) id = s.id;
      }
      // At the very end of the page the last section may never reach the line.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) id = sections.at(-1)?.id;
      setCurrent(id);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(find);
    };
    find();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);

  return (
    <nav aria-label="In this post" className="-ml-2.5 flex flex-col gap-0.5">
      <span className="px-2.5 pb-1.5 text-[12px] text-muted">In this post</span>
      {sections.map((s) => {
        const here = s.id === current;
        return (
          <a
            key={s.id}
            href={`#${s.id}`}
            aria-current={here ? "location" : undefined}
            className={cn("relative rounded-md px-2.5 py-1.5 text-[13px] leading-snug transition-colors duration-150", here ? "text-ink" : "text-muted hover:text-ink")}
          >
            {here && <motion.span layoutId="post-section-here" transition={springLayout} aria-hidden className="absolute inset-0 rounded-md bg-hover" />}
            <span className="relative">{s.title}</span>
          </a>
        );
      })}
    </nav>
  );
}

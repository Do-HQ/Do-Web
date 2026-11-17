"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/**
 * A list and its detail, side by side on wide screens, each scrolling on its own
 * (Needs you, Agents). Below lg the page scrolls as one and callers open the
 * detail in a sheet.
 */
export function SplitPage({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-svh gap-x-14 px-4 pb-16 pt-6 sm:px-6 sm:pt-10 md:pl-10 md:pr-14 lg:h-svh lg:min-h-0 lg:overflow-hidden lg:py-0">
      {children}
    </main>
  );
}

/** The list column: a header that stays put, and rows that scroll under it. */
export function SplitList({
  label,
  width,
  header,
  children,
  scrollRef,
}: {
  label: string;
  width: number;
  header: ReactNode;
  children: ReactNode;
  scrollRef?: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <section
      aria-label={label}
      style={{ "--split-w": `${width}px` } as CSSProperties}
      className="flex w-full min-w-0 flex-col lg:h-full lg:w-[var(--split-w)] lg:shrink-0"
    >
      <div className="sticky top-12 z-10 -mx-4 -mt-6 flex flex-col gap-3.5 bg-bg px-4 pb-2 pt-6 sm:-mx-6 sm:-mt-10 sm:px-6 sm:pt-10 md:top-0 lg:static lg:mx-0 lg:mt-0 lg:px-0 lg:pb-3 lg:pt-10">
        {header}
      </div>
      <FadeScroll
        innerRef={scrollRef}
        className="lg:-mx-2.5 lg:px-2.5 lg:pb-16"
      >
        {children}
      </FadeScroll>
    </section>
  );
}

/** The detail column. Goes back to the top whenever `resetKey` changes. */
export function SplitDetail({
  label,
  resetKey,
  children,
}: {
  label: string;
  resetKey: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={label} className="flex min-w-0 flex-1 flex-col lg:h-full">
      <FadeScroll resetKey={resetKey} className="lg:pb-16 lg:pt-10">
        {children}
      </FadeScroll>
    </section>
  );
}

/**
 * Scrolls on wide screens. Content fades out at an edge only while there's
 * more to scroll that way, so nothing is cut off with a hard line, and the
 * scrollbar shows only while the pointer is over it.
 */
function FadeScroll({
  children,
  className,
  resetKey,
  innerRef,
}: {
  children: ReactNode;
  className?: string;
  resetKey?: string;
  innerRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const own = useRef<HTMLDivElement>(null);
  const ref = innerRef ?? own;
  const content = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ top: false, bottom: false });

  const check = (el: HTMLElement | null) => {
    if (!el) return;
    const top = el.scrollTop > 1;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
    setEdge((e) => (e.top === top && e.bottom === bottom ? e : { top, bottom }));
  };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const top = el.scrollTop > 1;
      const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 1;
      setEdge((e) => (e.top === top && e.bottom === bottom ? e : { top, bottom }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (content.current) ro.observe(content.current);
    return () => ro.disconnect();
  }, [ref]);

  useEffect(() => {
    if (resetKey === undefined || !ref.current) return;
    ref.current.scrollTop = 0;
  }, [resetKey, ref]);

  const mask =
    edge.top || edge.bottom
      ? `linear-gradient(to bottom, transparent, #000 ${edge.top ? 24 : 0}px, #000 calc(100% - ${edge.bottom ? 40 : 0}px), transparent)`
      : undefined;

  return (
    <div
      ref={ref}
      onScroll={(e) => check(e.currentTarget)}
      style={{ maskImage: mask, WebkitMaskImage: mask }}
      className={cn(
        "lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain",
        "[scrollbar-color:transparent_transparent] [scrollbar-width:thin] hover:[scrollbar-color:var(--color-rule)_transparent]",
        className,
      )}
    >
      <div ref={content}>{children}</div>
    </div>
  );
}

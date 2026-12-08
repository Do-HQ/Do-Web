"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, CodeInline, Globe, House, Lightning, UsersThree } from "@/components/ui/icons";
import { AgentGlyph } from "@/components/ui/identity";
import { cn } from "@/lib/utils";

type Icon = React.ComponentType<{ size?: number; className?: string }>;

/** Each topic's own icon and color; a topic that isn't here gets the next color in line. */
const LOOKS: Record<string, { icon: Icon; color: string }> = {
  product: { icon: Lightning, color: "#8f6ff0" },
  agents: { icon: AgentGlyph, color: "#e8692a" },
  engineering: { icon: CodeInline, color: "#e9a400" },
  company: { icon: UsersThree, color: "#4a8fe8" },
  news: { icon: Globe, color: "#4a8fe8" },
};
const SPARE = ["#d6589f", "#4a8fe8", "#e9a400", "#8f6ff0"];

/**
 * The blog's own menu: everything, then each topic. Down the side on a wide
 * screen with a bar beside the one you're on; a row you can swipe on a phone.
 */
export function BlogTopics({ topics }: { topics: { slug: string; name: string }[] }) {
  const pathname = usePathname();
  const items = [
    { href: "/blog", label: "Home", icon: House as Icon, color: "#8fa62a" },
    ...topics.map((t, i) => ({ href: `/blog/topic/${t.slug}`, label: t.name, icon: LOOKS[t.slug]?.icon ?? BookOpen, color: LOOKS[t.slug]?.color ?? SPARE[i % SPARE.length]! })),
  ];
  return (
    <nav aria-label="Blog topics" className="-mx-4 flex gap-1 overflow-x-auto px-4 md:mx-0 md:flex-col md:gap-0.5 md:overflow-visible md:px-0">
      {items.map((it) => {
        const here = pathname === it.href;
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={here ? "page" : undefined}
            className={cn(
              "relative flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-medium outline-none transition-colors duration-150 hover:bg-hover-soft focus-visible:bg-hover-soft",
              here ? "text-ink max-md:bg-hover-soft" : "text-muted hover:text-ink",
            )}
          >
            {here && <span aria-hidden style={{ background: it.color }} className="absolute inset-y-1.5 -left-px hidden w-[2px] rounded-full md:block" />}
            <span style={{ color: it.color }} className="inline-flex">
              <it.icon size={16} />
            </span>
            {it.label}
          </Link>
        );
      })}
    </nav>
  );
}

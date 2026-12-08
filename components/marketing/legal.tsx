import { cn } from "@/lib/utils";
import { SITE_COLUMN } from "./site-chrome";

/**
 * Shared layout for the Terms and Privacy pages: one readable column inside
 * the site column.
 * Bracketed values ([COMPANY], [CONTACT EMAIL], …) are for the business to
 * fill in, and both pages need a lawyer's review before launch.
 */
export const LEGAL = {
  company: "[COMPANY]",
  // The work address for now; it moves to our own domain later.
  email: "thewkndprojectsss@gmail.com",
  address: "[POSTAL ADDRESS]",
  law: "[GOVERNING LAW]",
  updated: "November 13, 2026",
};

export function LegalPage({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <main className={cn(SITE_COLUMN, "flex-1 pb-24 pt-14")}>
      <div className="max-w-[680px]">
        <p className="text-[12px] text-muted">Last updated {LEGAL.updated}</p>
        <h1 className="mt-2 text-balance text-[32px] font-semibold tracking-[-0.03em]">{title}</h1>
        <p className="mt-3 text-pretty text-[16px] leading-relaxed text-ink-2">{lead}</p>
        <div className="legal mt-10 flex flex-col gap-8 text-[15px] leading-relaxed text-ink-2 [&_h2]:mb-2 [&_h2]:text-[17px] [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:text-ink [&_li]:mt-1.5 [&_p+p]:mt-3 [&_ul+p]:mt-3 [&_strong]:font-medium [&_strong]:text-ink [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
      </div>
    </main>
  );
}

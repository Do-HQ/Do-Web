import Link from "next/link";
import { Logo } from "./logo";

/**
 * Shared layout for the Terms and Privacy pages: one readable column.
 * Bracketed values ([COMPANY], [CONTACT EMAIL], …) are for the business to
 * fill in, and both pages need a lawyer's review before launch.
 */
export const LEGAL = {
  company: "[COMPANY]",
  email: "[CONTACT EMAIL]",
  address: "[POSTAL ADDRESS]",
  law: "[GOVERNING LAW]",
  updated: "November 13, 2026",
};

export function LegalPage({ title, lead, children }: { title: string; lead: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[680px] flex-col px-4 pb-24 pt-6 sm:px-6">
      <header className="flex items-center justify-between">
        <Logo />
        <nav className="flex gap-1 text-[13px] text-muted">
          <Link href="/terms" className="rounded-md px-2 py-1 transition-colors hover:bg-hover hover:text-ink">
            Terms
          </Link>
          <Link href="/privacy" className="rounded-md px-2 py-1 transition-colors hover:bg-hover hover:text-ink">
            Privacy
          </Link>
        </nav>
      </header>
      <main className="mt-16">
        <p className="text-[12px] text-faint">Last updated {LEGAL.updated}</p>
        <h1 className="mt-2 text-balance text-[32px] font-semibold tracking-[-0.03em]">{title}</h1>
        <p className="mt-3 text-pretty text-[16px] leading-relaxed text-ink-2">{lead}</p>
        <div className="legal mt-10 flex flex-col gap-8 text-[15px] leading-relaxed text-ink-2 [&_h2]:mb-2 [&_h2]:text-[17px] [&_h2]:font-semibold [&_h2]:tracking-[-0.01em] [&_h2]:text-ink [&_li]:mt-1.5 [&_p+p]:mt-3 [&_ul+p]:mt-3 [&_strong]:font-medium [&_strong]:text-ink [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:pl-5">
          {children}
        </div>
      </main>
    </div>
  );
}

import { SiteFooter, SiteHeader } from "@/components/marketing/site-chrome";

/** Every public page: the shared header, the page, the shared footer. */
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col overflow-x-clip bg-bg">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
}

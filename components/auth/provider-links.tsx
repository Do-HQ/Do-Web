"use client";

import { useEffect, useState } from "react";
import { BrandLogo } from "@/components/integrations/brand-logos";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { Provider } from "@/lib/server/oauth";

const LABEL: Record<Provider, string> = { google: "Google", github: "GitHub" };

/**
 * "Sign in with Google/GitHub". Real navigations (not fetch): the browser
 * goes to the provider and comes back to /api/auth/oauth/<provider>/callback.
 */
export function ProviderLinks({ providers, next, verb = "Sign in" }: { providers: Provider[]; next: string | null; verb?: string }) {
  const [leaving, setLeaving] = useState<Provider | null>(null);
  // Back from the provider's page restores this one as it was left; unlock the buttons.
  useEffect(() => {
    const reset = (e: PageTransitionEvent) => e.persisted && setLeaving(null);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);
  return (
    <div className="flex flex-col gap-2">
      {providers.map((p) => {
        const brand = p === "google" ? "google" : "github";
        return (
          <Button
            key={p}
            asChild
            variant="soft"
            size="lg"
            className={cn("h-10 w-full gap-2", leaving && "pointer-events-none", leaving && leaving !== p && "opacity-50")}
          >
            <a href={`/api/auth/oauth/${p}${next ? `?next=${encodeURIComponent(next)}` : ""}`} onClick={() => setLeaving(p)} aria-disabled={leaving ? true : undefined}>
              <BrandLogo brand={brand} size={15} />
              {leaving === p ? `Opening ${LABEL[p]}…` : `${verb} with ${LABEL[p]}`}
            </a>
          </Button>
        );
      })}
    </div>
  );
}

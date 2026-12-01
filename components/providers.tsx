"use client";

import { CheckCircle, IconContext, Info, Spinner, Warning, WarningCircle } from "@/components/ui/icons";
import { MotionConfig } from "motion/react";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { spring } from "@/lib/motion";
import { CommandPalette } from "@/components/shell/command-palette";
import { QueryClientProvider } from "@tanstack/react-query";
import { getQueryClient } from "@/lib/query-client";
import { NetworkStatus } from "@/components/system/network-status";

const iconDefaults = { size: 16, weight: "light" as const };

export function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient();
  return (
    <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
      <MotionConfig reducedMotion="user" transition={spring}>
        <IconContext.Provider value={iconDefaults}>
          <TooltipProvider delayDuration={400}>
            {children}
            <CommandPalette />
            <NetworkStatus />
            <Toaster
              position="bottom-center"
              gap={8}
              icons={{
                success: <CheckCircle size={16} className="text-success-ink" />,
                info: <Info size={16} className="text-muted" />,
                warning: <Warning size={16} className="text-[#B54708] dark:text-[#FDB022]" />,
                error: <WarningCircle size={16} className="text-[#B42318] dark:text-[#F97066]" />,
                loading: <Spinner size={16} className="animate-spin text-muted" />,
              }}
              toastOptions={{
                unstyled: true,
                classNames: {
                  // Wraps long messages instead of cutting them off; softly rounded, not a pill.
                  toast:
                    "float-surface flex w-[min(420px,calc(100vw-32px))] items-start gap-2.5 rounded-[12px] bg-float px-3.5 py-2.5 font-sans text-[13px] leading-snug text-ink",
                  icon: "mt-px flex shrink-0 items-center",
                  content: "flex min-w-0 flex-1 flex-col gap-0.5",
                  title: "text-pretty break-words",
                  description: "text-[12px] text-muted",
                  actionButton: "shrink-0 -my-0.5 h-6 rounded-md bg-hover px-2 text-[12px] font-medium text-ink transition-colors hover:bg-selected",
                  cancelButton: "shrink-0 -my-0.5 h-6 rounded-md px-2 text-[12px] text-muted transition-colors hover:bg-hover",
                },
              }}
            />
          </TooltipProvider>
        </IconContext.Provider>
      </MotionConfig>
    </ThemeProvider>
    </QueryClientProvider>
  );
}

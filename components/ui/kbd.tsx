import { cn } from "@/lib/utils";

export function Kbd({ className, children }: { className?: string; children: React.ReactNode }) {
  return <kbd className={cn("tabular-nums text-[11px] text-faint", className)}>{children}</kbd>;
}

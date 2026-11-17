import Link from "next/link";
import { cn } from "@/lib/utils";

/** The outlined squircle. */
export function LogoMark({
  size = 20,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      className={cn("shrink-0", className)}
    >
      <path d="M12 3c6.5 0 9 2.5 9 9s-2.5 9-9 9-9-2.5-9-9 2.5-9 9-9z" />
    </svg>
  );
}

/** Mark + wordmark, linking home. */
export function Logo({
  href = "/",
  className,
}: {
  href?: string;
  className?: string;
}) {
  return (
    <Link
      href={href}
      aria-label="Squircle home"
      className={cn(
        "group -mx-1.5 inline-flex h-8 items-center gap-2 rounded-md px-1.5 text-[14px] font-semibold tracking-[-0.01em] text-ink",
        className,
      )}
    >
      <LogoMark
        size={20}
        className="transition-transform duration-300 ease-out group-hover:rotate-[-8deg]"
      />
      Squircle
    </Link>
  );
}

/** The brand mark: two hand-drawn squircles (from the original Squircle logo). */
export function BrandMark({
  size = 40,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/squircle-mark.svg"
      alt=""
      aria-hidden
      width={size}
      height={Math.round(size * 1.075)}
      className={cn("shrink-0 select-none", className)}
      draggable={false}
    />
  );
}

/**
 * The full lockup, as on the original: the wordmark sits over the mark, with
 * an orange full stop. Used centered on the landing page and sign-in screens.
 */
export function BrandLogo({
  href = "/",
  size = "md",
  className,
}: {
  href?: string;
  size?: "md" | "lg";
  className?: string;
}) {
  const lg = size === "lg";
  return (
    <Link
      href={href}
      aria-label="Squircle home"
      className={cn(
        "group relative inline-flex items-center justify-center rounded-lg",
        lg ? "h-16 px-3" : "h-12 px-2",
        className,
      )}
    >
      <BrandMark
        size={lg ? 42 : 36}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-90 transition-transform duration-500 ease-out group-hover:rotate-[-6deg] group-hover:scale-105"
      />
      <span
        className={cn(
          "relative font-semibold tracking-[-0.05em] text-ink [text-shadow:0_0_6px_var(--bg),0_0_2px_var(--bg)] font-sans",
          lg ? "text-[20px]" : "text-[16px]",
        )}
      >
        Squircle<span className="text-[#E63D20]">.</span>
      </span>
    </Link>
  );
}

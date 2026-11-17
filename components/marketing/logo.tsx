import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Squircle's logo, the same one as the original app (Do-Web):
 * - the mark: two hand-drawn orange squircles (public/brand/logo-mark.png);
 * - the full logo: the bold "Squircle." wordmark over the mark (public/brand/logo-full.png).
 */

const FULL_RATIO = 447 / 217; // logo-full.png is 447 × 217

/** The mark on its own: two hand-drawn squircles. */
export function LogoMark({ size = 20, className }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/logo-mark.png"
      alt=""
      aria-hidden
      width={size}
      height={size}
      draggable={false}
      className={cn("shrink-0 select-none", className)}
    />
  );
}

/** The full logo, compact, linking home (legal pages and other small headers). */
export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  const h = 32;
  return (
    <Link href={href} aria-label="Squircle home" className={cn("group -mx-1 inline-flex items-center rounded-md px-1", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/logo-full.png"
        alt="Squircle"
        width={Math.round(h * FULL_RATIO)}
        height={h}
        draggable={false}
        className="select-none transition-transform duration-300 ease-out group-hover:-rotate-2"
      />
    </Link>
  );
}

/** The mark, larger (kept for places that showed the mark on its own). */
export function BrandMark({ size = 40, className }: { size?: number; className?: string }) {
  return <LogoMark size={size} className={className} />;
}

/** The full logo, centered on the landing page and sign-in screens. */
export function BrandLogo({ href = "/", size = "md", className }: { href?: string; size?: "md" | "lg"; className?: string }) {
  const h = size === "lg" ? 64 : 48;
  return (
    <Link href={href} aria-label="Squircle home" className={cn("group inline-flex items-center justify-center rounded-lg", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/logo-full.png"
        alt="Squircle"
        width={Math.round(h * FULL_RATIO)}
        height={h}
        draggable={false}
        className="select-none transition-transform duration-500 ease-out group-hover:-rotate-2 group-hover:scale-105"
      />
    </Link>
  );
}

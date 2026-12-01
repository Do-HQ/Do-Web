import Link from "next/link";
import { BrandLogo } from "@/components/marketing/logo";

/**
 * Sign-in screens: one calm centered column on the app's plain background,
 * with the logo on top and the terms line at the foot. Sign-in forms keep
 * themselves narrow (AuthStack, 360px); onboarding takes a wider column.
 */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col items-center bg-bg px-4">
      <main className="flex w-full max-w-[600px] flex-1 flex-col justify-center py-12">
        <div className="mb-7 flex justify-center">
          <BrandLogo size="lg" />
        </div>
        {children}
      </main>
      <p className="mb-6 max-w-[360px] text-pretty text-center text-[12px] leading-relaxed text-faint">
        By continuing, you agree to Squircle&apos;s{" "}
        <Link href="/terms" className="underline decoration-ghost underline-offset-2 transition-colors hover:text-ink-2 hover:decoration-current">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline decoration-ghost underline-offset-2 transition-colors hover:text-ink-2 hover:decoration-current">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}

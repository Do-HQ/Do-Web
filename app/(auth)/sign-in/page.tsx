import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailForm } from "@/components/auth/email-form";
import { signInProviders } from "@/lib/server/providers";

export const metadata: Metadata = { title: "Log in" };

export default async function SignInPage() {
  const providers = await signInProviders();
  return (
    <Suspense>
      <EmailForm mode="sign-in" providers={providers} />
    </Suspense>
  );
}

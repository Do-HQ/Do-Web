import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailForm } from "@/components/auth/email-form";
import { signInProviders } from "@/lib/server/providers";

export const metadata: Metadata = { title: "Sign up" };

export default async function SignUpPage() {
  const providers = await signInProviders();
  return (
    <Suspense>
      <EmailForm mode="sign-up" providers={providers} />
    </Suspense>
  );
}

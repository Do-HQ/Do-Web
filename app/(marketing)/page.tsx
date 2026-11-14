import type { Metadata } from "next";
import { Hero } from "@/components/marketing/hero";
import { sessionToken } from "@/lib/server/session";

export const metadata: Metadata = {
  title: { absolute: "Squircle: agents do the work, you make the calls" },
  description: "Describe a goal in one sentence. Squircle drafts the plan, agents do most of the tasks, and they ask a person before anything risky.",
};

/** The homepage is just the hero. Signed-in visitors get a way straight back into the app. */
export default async function LandingPage() {
  return <Hero signedIn={!!(await sessionToken())} />;
}

import type { Metadata } from "next";
import { Hero } from "@/components/marketing/hero";
import { sessionToken } from "@/lib/server/session";

export const metadata: Metadata = {
  title: { absolute: "Squircle: agents do the work, you make the calls" },
  description: "Describe a goal in one sentence. Squircle drafts the plan, agents do most of the tasks, and they ask a person before anything risky.",
  alternates: { canonical: "/" },
  // A page's openGraph replaces the layout's, so it repeats the shared parts and the image.
  openGraph: {
    type: "website",
    siteName: "Squircle",
    locale: "en_US",
    title: "Squircle: agents do the work, you make the calls",
    url: "/",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Squircle: a workspace where people and AI agents work together" }],
  },
};

/** The homepage is just the hero. Signed-in visitors get a way straight back into the app. */
export default async function LandingPage() {
  return <Hero signedIn={!!(await sessionToken())} />;
}

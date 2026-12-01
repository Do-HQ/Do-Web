"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { LostArt, StatusScreen } from "./status-screen";

export function NotFoundScreen() {
  const router = useRouter();
  return (
    <StatusScreen
      art={<LostArt />}
      code="Error 404"
      title="This page wandered off"
      body="The link may be old, or the page was moved or deleted. It might also be in a workspace you're not part of."
      actions={
        <>
          <Button variant="soft" size="lg" className="h-10 w-full gap-1.5 px-4 sm:w-auto" onClick={() => (history.length > 1 ? router.back() : router.push("/home"))}>
            <ArrowLeft size={14} />
            Go back
          </Button>
          <Button asChild variant="accent" size="lg" className="h-10 w-full gap-1.5 px-4 sm:w-auto">
            <Link href="/home">
              Go to Home
              <ArrowRight size={14} />
            </Link>
          </Button>
        </>
      }
      footnote="If someone sent you this link, ask them for a fresh one."
    />
  );
}

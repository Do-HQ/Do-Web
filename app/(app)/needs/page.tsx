import { Suspense } from "react";
import { NeedsView } from "@/components/needs/needs-view";

export const metadata = { title: "Needs you" };

export default function NeedsPage() {
  // Suspense: the view reads ?d= to open one decision.
  return (
    <Suspense>
      <NeedsView />
    </Suspense>
  );
}

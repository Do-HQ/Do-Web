"use client";

import { ErrorScreen } from "@/components/system/error-screen";

/** When a page can't load: offline, the server unreachable, or an error. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen error={error} reset={reset} />;
}

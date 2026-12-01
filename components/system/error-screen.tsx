"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowCounterClockwise } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { ErrorArt, OfflineArt, StatusScreen } from "./status-screen";

const subscribe = (cb: () => void) => {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
};
/** Whether the browser has a connection (always true while rendering on the server). */
export function useOnline() {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
}

/** Errors that mean "couldn't reach the server", not "the server said no". */
function isNetworkError(error: Error & { code?: string }) {
  return (
    error.code === "offline" ||
    error.code === "api_unreachable" ||
    /failed to fetch|network|load failed|fetch failed|ECONNREFUSED|can't reach its server|api_unreachable/i.test(error.message)
  );
}

/**
 * What a page shows when it can't load. Offline and "server unreachable" get
 * their own calm screen and try again by themselves once the connection is
 * back; anything else is a plain "something went wrong" with a reference.
 */
export function ErrorScreen({ error, reset }: { error: Error & { digest?: string; code?: string }; reset: () => void }) {
  const online = useOnline();
  const network = !online || isNetworkError(error);
  const [retrying, setRetrying] = useState(false);

  const retry = () => {
    setRetrying(true);
    // Give the spinner a beat so a quick failure doesn't look like nothing happened.
    setTimeout(() => {
      reset();
      setRetrying(false);
    }, 450);
  };

  // Back online: try again without being asked.
  useEffect(() => {
    if (!network) return;
    const back = () => retry();
    window.addEventListener("online", back);
    return () => window.removeEventListener("online", back);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [network]);

  useEffect(() => {
    if (!network) console.error(error);
  }, [error, network]);

  const tryAgain = (
    <Button variant="accent" size="lg" className="h-10 w-full gap-1.5 px-4 sm:w-auto" onClick={retry} disabled={retrying}>
      <ArrowCounterClockwise size={14} className={retrying ? "animate-spin" : undefined} />
      {retrying ? "Trying…" : "Try again"}
    </Button>
  );
  const home = (
    <Button asChild variant="soft" size="lg" className="h-10 w-full px-4 sm:w-auto">
      <Link href="/home">Go to Home</Link>
    </Button>
  );

  if (network) {
    return (
      <StatusScreen
        art={<OfflineArt />}
        title={online ? "Can't reach Squircle" : "You're offline"}
        body={
          online
            ? "Your connection is fine, but Squircle's server isn't answering. It's usually back within a minute."
            : "Check your Wi-Fi or mobile data. This page reloads by itself as soon as you're back."
        }
        actions={
          <>
            {home}
            {tryAgain}
          </>
        }
        footnote={online ? "Nothing you did was lost: your last saved changes are safe." : "Anything you saved before you went offline is safe."}
      />
    );
  }
  return (
    <StatusScreen
      art={<ErrorArt />}
      title="Something went wrong"
      body="This page hit a problem on our side. Trying again usually fixes it. If it keeps happening, let us know."
      actions={
        <>
          {home}
          {tryAgain}
        </>
      }
      footnote={error.digest ? <span className="tabular-nums">Reference {error.digest}</span> : undefined}
    />
  );
}

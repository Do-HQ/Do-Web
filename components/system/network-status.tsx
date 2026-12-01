"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "@/services/http";
import { useOnline } from "./error-screen";

type State = "ok" | "offline" | "unreachable" | "back";

/**
 * A small pill at the top of the screen while the connection is gone, or
 * while Squircle's server isn't answering. Pages keep what they've loaded;
 * when the connection returns it says so briefly, and data refreshes itself.
 */
export function NetworkStatus() {
  const online = useOnline();
  const qc = useQueryClient();
  const [unreachable, setUnreachable] = useState(false);
  const [back, setBack] = useState(false);
  const wasDown = useRef(false);

  // Requests that fail for network reasons (not "the server said no") mean the server is unreachable.
  useEffect(() => {
    return qc.getQueryCache().subscribe((e) => {
      if (e.type !== "updated") return;
      const { status, error } = e.query.state;
      if (status === "error" && error instanceof ApiError && (error.code === "offline" || error.code === "api_unreachable" || error.status === 502 || error.status === 503)) {
        setUnreachable(true);
      } else if (status === "success" && e.action.type === "success") {
        setUnreachable(false);
      }
    });
  }, [qc]);

  const down = !online || unreachable;
  useEffect(() => {
    if (down) {
      wasDown.current = true;
      return;
    }
    if (!wasDown.current) return;
    wasDown.current = false;
    setBack(true);
    qc.invalidateQueries();
    const t = setTimeout(() => setBack(false), 2600);
    return () => clearTimeout(t);
  }, [down, qc]);

  const state: State = !online ? "offline" : unreachable ? "unreachable" : back ? "back" : "ok";
  const text = {
    offline: "You're offline. Changes won't save until you're back.",
    unreachable: "Can't reach Squircle. Retrying…",
    back: "Back online",
    ok: "",
  }[state];

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex justify-center px-4">
      <AnimatePresence>
        {state !== "ok" && (
          <motion.div
            key={state}
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98, transition: { duration: 0.18 } }}
            role="status"
            className="float-surface pointer-events-auto flex max-w-full items-center gap-2.5 rounded-full bg-float py-2 pl-3 pr-4 text-[13px] text-ink"
          >
            <span className="relative flex size-2 shrink-0">
              {state !== "back" && <span className="absolute inset-0 animate-ping rounded-full bg-[#F79009] opacity-60" />}
              <span className={state === "back" ? "size-2 rounded-full bg-[#12B76A]" : "relative size-2 rounded-full bg-[#F79009]"} />
            </span>
            <span className="truncate">{text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

"use client";

import { useSyncExternalStore } from "react";

// One shared minute ticker for every "now" line on screen.
let now = 0;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | null = null;

function tick() {
  const next = Math.floor(Date.now() / 60000) * 60000;
  if (next !== now) {
    now = next;
    listeners.forEach((l) => l());
  }
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!timer) {
    tick();
    timer = setInterval(tick, 15000);
  }
  return () => {
    listeners.delete(cb);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

const getSnapshot = () => {
  if (!now) tick();
  return now;
};

/** Current time rounded to the minute; 0 during server render (so nothing time-based is rendered there). */
export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}

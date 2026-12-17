"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/*
  Dictation with the browser's own speech recognition (Chrome, Edge, Safari).
  Words arrive as you speak: `interim` is the guess for what you're saying
  now, and each settled phrase goes to `onFinal`. It keeps listening through
  pauses until you stop it.

  Note: Chrome and Edge send the audio to their speech service to recognise it;
  Safari can do it on the device.
*/

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  onspeechstart: (() => void) | null;
  onspeechend: (() => void) | null;
};

function recognizer(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export const dictationSupported = () => !!recognizer();

/** Spoken punctuation, for English: "comma", "full stop", "new line"… */
const SPOKEN: [RegExp, string][] = [
  [/\s*\b(new paragraph)\b\s*/gi, "\n\n"],
  [/\s*\b(new line|next line)\b\s*/gi, "\n"],
  [/\s*\b(full stop|period)\b/gi, "."],
  [/\s*\bcomma\b/gi, ","],
  [/\s*\bquestion mark\b/gi, "?"],
  [/\s*\b(exclamation mark|exclamation point)\b/gi, "!"],
  [/\s*\bcolon\b/gi, ":"],
  [/\s*\bsemicolon\b/gi, ";"],
  [/\b(open quote)\s*/gi, "“"],
  [/\s*\b(close quote)\b/gi, "”"],
  [/\b(dash)\b/gi, "–"],
];

/** Turns a spoken phrase into written text: punctuation words become marks. */
export function written(phrase: string, lang: string): string {
  let s = phrase.trim();
  if (lang.toLowerCase().startsWith("en")) for (const [re, mark] of SPOKEN) s = s.replace(re, mark);
  return s.replace(/[ \t]+([.,?!:;])/g, "$1");
}

/**
 * Joins a new phrase onto the text before the cursor: a space between words,
 * and a capital letter after a sentence ends (or at the start).
 */
export function joinSpoken(before: string, phrase: string): string {
  if (!phrase) return "";
  const startsSentence = /(^|[.!?]\s*|\n\s*)$/.test(before);
  let out = startsSentence ? phrase.charAt(0).toUpperCase() + phrase.slice(1) : phrase;
  if (before && !/[\s\n(“]$/.test(before) && !/^[.,?!:;\n]/.test(out)) out = " " + out;
  return out;
}

/** How long the mic stays on with nobody speaking before it turns itself off. */
export const QUIET_STOP_MS = 2 * 60_000;

export function useDictation(onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const wanted = useRef(false);
  // Whether it has heard anything since you pressed the mic. A browser with no
  // speech service (Arc, Brave) fails at once, before hearing a word; a working
  // one only ends after a pause or a minute of talking.
  const everHeard = useRef(false);
  const quickFails = useRef(0);
  const startedAt = useRef(0);
  const lastSpeech = useRef(0);
  // Words heard but not yet settled when a session ends: kept, not lost.
  const pending = useRef("");
  // Lets a session start the next one (and retries call the latest version).
  const relaunch = useRef<(attempt?: number) => void>(() => {});
  const finalRef = useRef(onFinal);
  useEffect(() => {
    finalRef.current = onFinal;
  });
  const lang = typeof navigator !== "undefined" ? navigator.language || "en-US" : "en-US";

  const settle = useCallback(() => {
    const p = pending.current.trim();
    pending.current = "";
    if (p) finalRef.current(written(p, lang));
  }, [lang]);

  const stop = useCallback(() => {
    wanted.current = false;
    rec.current?.stop();
    settle();
    setListening(false);
    setSpeaking(false);
    setInterim("");
  }, [settle]);

  const fail = useCallback((code: string) => {
    wanted.current = false;
    rec.current?.abort();
    setError(code);
    setListening(false);
    setSpeaking(false);
    setInterim("");
  }, []);

  /** One recognition session. Browsers end these on their own; while you're still dictating, a fresh one takes over. */
  const launch = useCallback(
    (attempt = 0) => {
      const R = recognizer();
      if (!R || !wanted.current) return;
      const r = new R();
      r.lang = lang;
      r.continuous = true;
      r.interimResults = true;
      r.onresult = (e) => {
        everHeard.current = true;
        quickFails.current = 0;
        lastSpeech.current = Date.now();
        let now = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i]!;
          if (res.isFinal) {
            pending.current = "";
            finalRef.current(written(res[0].transcript, lang));
          } else now += res[0].transcript;
        }
        pending.current = now;
        setInterim(now.trim());
      };
      r.onspeechstart = () => {
        lastSpeech.current = Date.now();
        setSpeaking(true);
      };
      r.onspeechend = () => setSpeaking(false);
      r.onerror = (e) => {
        if (process.env.NODE_ENV !== "production") console.info("[dictation] error:", e.error);
        // Pauses, cancels and network blips: the next session carries on.
        if (e.error === "no-speech" || e.error === "aborted" || e.error === "network") return;
        fail(e.error);
      };
      r.onend = () => {
        if (rec.current !== r) return; // an older session finishing late
        setSpeaking(false);
        settle(); // anything half-said goes in now, not lost between sessions
        if (!wanted.current) {
          setListening(false);
          setInterim("");
          return;
        }
        // Ending straight away, before ever hearing a word, again and again: there's no speech service here.
        if (!everHeard.current && Date.now() - startedAt.current < 1500) {
          quickFails.current += 1;
          if (quickFails.current >= 3) return fail("no-service");
        }
        // Nobody has spoken for a while: turn the mic off rather than listen forever.
        if (Date.now() - lastSpeech.current > QUIET_STOP_MS) {
          wanted.current = false;
          setListening(false);
          setInterim("");
          setError("quiet");
          return;
        }
        setTimeout(() => relaunch.current(), 120);
      };
      rec.current = r;
      startedAt.current = Date.now();
      try {
        r.start();
        setListening(true);
      } catch {
        // Still winding down from the last session: try again shortly.
        if (attempt < 5) setTimeout(() => relaunch.current(attempt + 1), 250 * (attempt + 1));
        else fail("start");
      }
    },
    [lang, settle, fail],
  );

  useEffect(() => {
    relaunch.current = launch;
  }, [launch]);

  const start = useCallback(() => {
    if (!recognizer()) {
      setError("unsupported");
      return;
    }
    setError(null);
    wanted.current = true;
    everHeard.current = false;
    quickFails.current = 0;
    lastSpeech.current = Date.now();
    pending.current = "";
    launch();
  }, [launch]);

  useEffect(
    () => () => {
      wanted.current = false;
      rec.current?.abort();
    },
    [],
  );

  return { listening, speaking, interim, error, start, stop, lang };
}

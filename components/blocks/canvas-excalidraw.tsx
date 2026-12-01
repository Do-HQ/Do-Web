"use client";

import "@excalidraw/excalidraw/index.css";
import { Excalidraw, convertToExcalidrawElements } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useRef, useState } from "react";

const STICKIES = [
  { x: 40, y: 50, text: "Hero: one line,\none button", bg: "#FFF3C4" },
  { x: 300, y: 130, text: "Pricing: 3 plans,\nFAQ under it", bg: "#DDEBFF" },
  { x: 560, y: 60, text: "Launch email\nlinks to pricing", bg: "#E3F4E7" },
];

function seedElements() {
  return convertToExcalidrawElements([
    ...STICKIES.map((s) => ({
      type: "rectangle" as const,
      x: s.x,
      y: s.y,
      width: 180,
      height: 90,
      backgroundColor: s.bg,
      strokeColor: "transparent",
      fillStyle: "solid" as const,
      roughness: 0,
      roundness: { type: 3 as const },
      label: { text: s.text, fontSize: 16, strokeColor: "#1A1A1A" },
    })),
    { type: "arrow" as const, x: 222, y: 100, width: 76, height: 70, strokeColor: "#A3A3A3", strokeStyle: "dashed" as const, roughness: 0 },
    { type: "arrow" as const, x: 482, y: 170, width: 76, height: -60, strokeColor: "#A3A3A3", strokeStyle: "dashed" as const, roughness: 0 },
  ]);
}

/*
  Light and dark mode: drawings are always stored in light-mode colours, and in
  dark mode Excalidraw inverts the drawing so it reads on a dark page. That
  inversion would also flip the page colour, so Excalidraw draws no background
  of its own ("transparent") and the block's background, which already follows
  the theme, shows through.
*/
const INK = "#1A1A1A";

type Props = {
  /** Saved scene elements; seeded stickies when empty. */
  elements?: readonly unknown[];
  /** The block's background. Shown by the block itself, behind a transparent canvas. */
  background?: string;
  grid: boolean;
  dark: boolean;
  /** Full toolbar and menus (fullscreen) vs. a quieter inline canvas. */
  full?: boolean;
  onElements: (elements: readonly unknown[]) => void;
};

export default function CanvasExcalidraw({ elements, grid, dark, full, onElements }: Props) {
  const [api, setApi] = useState<ExcalidrawImperativeAPI | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const lastVersion = useRef(-1);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Mount-time scene only: later edits flow out through onChange, so this must not change.
  const [initialData] = useState(() => ({
      elements: (elements?.length ? elements : seedElements()) as ReturnType<typeof seedElements>,
      appState: { viewBackgroundColor: "transparent", currentItemStrokeColor: INK, currentItemRoughness: 0, currentItemFontFamily: 2, gridModeEnabled: grid },
      scrollToContent: true,
  }));

  // The grid follows the block settings live. The background is the block's own (see above).
  useEffect(() => {
    api?.updateScene({ appState: { viewBackgroundColor: "transparent", gridModeEnabled: grid } });
  }, [api, grid]);

  /*
    Excalidraw caches where its canvas sits on the screen. When the page
    scrolls, the block list animates, or the block is resized, that cache goes
    stale and clicks land in the wrong place. Refresh it whenever any of those
    happen, and right before the pointer interacts.
  */
  useEffect(() => {
    if (!api) return;
    let raf = 0;
    const refresh = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => api.refresh());
    };
    window.addEventListener("scroll", refresh, { capture: true, passive: true });
    window.addEventListener("resize", refresh);
    const el = box.current;
    el?.addEventListener("pointerenter", refresh);
    const ro = new ResizeObserver(refresh);
    if (el) ro.observe(el);
    refresh();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", refresh, { capture: true });
      window.removeEventListener("resize", refresh);
      el?.removeEventListener("pointerenter", refresh);
      ro.disconnect();
    };
  }, [api]);

  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div ref={box} className="h-full w-full">
      <Excalidraw
        excalidrawAPI={setApi}
        initialData={initialData}
        theme={dark ? "dark" : "light"}
        zenModeEnabled={false}
        onChange={(els) => {
          // onChange fires for every pointer move; only save when the drawing itself changed.
          const version = els.reduce((n, e) => n + e.version, 0);
          if (version === lastVersion.current) return;
          lastVersion.current = version;
          clearTimeout(timer.current);
          timer.current = setTimeout(() => onElements(els.filter((e) => !e.isDeleted)), 400);
        }}
        UIOptions={{
          canvasActions: {
            changeViewBackgroundColor: false,
            clearCanvas: !!full,
            export: false,
            loadScene: false,
            saveToActiveFile: false,
            toggleTheme: false,
            saveAsImage: !!full,
          },
          tools: { image: !!full },
        }}
      />
    </div>
  );
}

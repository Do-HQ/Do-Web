"use client";

import "@excalidraw/excalidraw/index.css";
import { Excalidraw, MainMenu } from "@excalidraw/excalidraw";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { useEffect, useRef, useState } from "react";

/*
  Light and dark mode: drawings are always stored in light-mode colours, and in
  dark mode Excalidraw inverts the drawing so it reads on a dark page. That
  inversion would also flip the page colour, so Excalidraw draws no background
  of its own ("transparent") and the block's background, which already follows
  the theme, shows through.
*/
const INK = "#1A1A1A";
/** Ink once saved by drawing in dark mode, before drawings were kept in light-mode colours. */
const OLD_DARK_INK = "#ececea";

/** Old dark-mode ink back to the light-mode ink, so it shows in both themes. */
function lightInk(els: readonly unknown[]) {
  return els.map((el) => {
    const e = el as { strokeColor?: string };
    return e.strokeColor?.toLowerCase() === OLD_DARK_INK ? { ...e, strokeColor: INK } : el;
  });
}

type Props = {
  /** Saved scene elements (an empty canvas starts blank). */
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
      // Excalidraw's element type isn't exported in a usable form; the saved scene is its own output.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      elements: lightInk(elements ?? []) as any,
      appState: {
        viewBackgroundColor: "transparent",
        gridModeEnabled: grid,
        // Squircle's defaults: clean lines, rounded corners, our ink colour, plain type.
        currentItemRoughness: 0,
        currentItemRoundness: "round" as const,
        // Always the light-mode ink: in dark mode Excalidraw inverts the drawing, so it shows light.
        currentItemStrokeColor: INK,
        currentItemStrokeWidth: 1,
        currentItemFontFamily: 2,
        currentItemFontSize: 16,
      },
      scrollToContent: !!elements?.length,
  }));

  // The grid follows the block settings live. The background is the block's own (see below).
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
    <div ref={box} className={full ? "h-full w-full" : "squircle-canvas--inline h-full w-full"}>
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
      >
        {/* Only what Squircle needs in the menu (shown in full screen); no Excalidraw links or socials. */}
        <MainMenu>
          <MainMenu.DefaultItems.SaveAsImage />
          <MainMenu.DefaultItems.ClearCanvas />
        </MainMenu>
      </Excalidraw>
    </div>
  );
}

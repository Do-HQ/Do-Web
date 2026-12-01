"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import { motion } from "motion/react";
import { ArrowsOut, Check, PencilSimple, Shapes, SlidersHorizontal, X } from "@/components/ui/icons";
import { useProject } from "@/lib/project-store";
import type { Block } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Viewer } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Tip } from "@/components/ui/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { springLayout } from "@/lib/motion";
import { cn } from "@/lib/utils";

// Excalidraw is heavy and browser-only, so it loads on demand when a Canvas block appears.
const CanvasExcalidraw = dynamic(() => import("./canvas-excalidraw"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse-dot rounded-2xl bg-hover-soft" />,
});

const HEIGHTS = { s: 280, m: 400, l: 560 } as const;
type Height = keyof typeof HEIGHTS;

const BACKGROUNDS = [
  { key: "paper", name: "Paper", light: "#FAFAF9", dark: "#1B1B1A" },
  { key: "white", name: "White", light: "#FFFFFF", dark: "#121212" },
  { key: "warm", name: "Warm", light: "#FBF6F1", dark: "#1F1A16" },
  { key: "cool", name: "Cool", light: "#F3F6FA", dark: "#151A20" },
  { key: "mint", name: "Mint", light: "#F2F8F4", dark: "#141C17" },
] as const;
type Bg = (typeof BACKGROUNDS)[number]["key"];

type CanvasProps = { title?: string; height?: Height; bg?: Bg; grid?: boolean; elements?: readonly unknown[] };

export function CanvasBlock({ block }: { block: Block }) {
  const setProps = useProject((s) => s.setBlockProps);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const p = (block.props ?? {}) as CanvasProps;
  const height: Height = p.height ?? "m";
  const bgDef = BACKGROUNDS.find((b) => b.key === (p.bg ?? "paper")) ?? BACKGROUNDS[0];
  const background = dark ? bgDef.dark : bgDef.light;
  const grid = !!p.grid;
  const [full, setFull] = useState(false);
  // The canvas is a picture until you click it, so scrolling the page over it
  // scrolls the page. Clicking turns editing on; clicking away or Esc turns it off.
  const [editing, setEditing] = useState(false);
  const frame = useRef<HTMLDivElement>(null);
  const empty = !p.elements?.length;
  const save = (elements: readonly unknown[]) => setProps(block.id, { elements });

  useEffect(() => {
    if (!editing) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Element | null;
      // Excalidraw's own pickers and menus count as inside.
      if (frame.current?.contains(t) || t?.closest?.(".excalidraw")) return;
      setEditing(false);
    };
    const esc = (e: KeyboardEvent) => {
      // Let Excalidraw use Esc first (to drop a selection or tool); a second Esc finishes.
      if (e.key !== "Escape") return;
      const busy = frame.current?.querySelector(".excalidraw textarea, .excalidraw .popover, .excalidraw [role=dialog]");
      if (!busy) setEditing(false);
    };
    document.addEventListener("pointerdown", away, true);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away, true);
      document.removeEventListener("keydown", esc);
    };
  }, [editing]);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <input
          aria-label="Canvas title"
          defaultValue={p.title ?? "Page sketch"}
          onBlur={(e) => setProps(block.id, { title: e.target.value })}
          className="-mx-1.5 min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-0.5 font-semibold outline-none transition-colors hover:bg-hover-soft focus:bg-hover-soft"
        />
        {editing && (
          <motion.span initial={{ opacity: 0, x: 4 }} animate={{ opacity: 1, x: 0 }} className="mr-1 hidden text-[12px] text-faint sm:inline">
            Editing · Esc to finish
          </motion.span>
        )}
        {editing && (
          <Button variant="soft" size="sm" onClick={() => setEditing(false)}>
            Done
          </Button>
        )}
        <CanvasSettings height={height} bg={bgDef.key} grid={grid} dark={dark} onChange={(patch) => setProps(block.id, patch)} />
        <Tip label="Full screen">
          <Button variant="ghost" size="icon-sm" aria-label="Open canvas full screen" onClick={() => setFull(true)}>
            <ArrowsOut size={14} />
          </Button>
        </Tip>
      </div>

      <motion.div
        ref={frame}
        initial={false}
        animate={{ height: HEIGHTS[height] }}
        transition={springLayout}
        data-editing={editing}
        className={cn(
          "squircle-canvas relative overflow-hidden rounded-2xl ring-inset transition-shadow duration-200",
          editing ? "ring-2 ring-[color-mix(in_oklab,var(--accent)_45%,transparent)]" : "ring-1 ring-rule",
        )}
        style={{ background }}
      >
        {/* While full screen is open, the inline copy steps aside so both never edit the same scene. */}
        {full ? (
          <button type="button" onClick={() => setFull(true)} className="flex h-full w-full items-center justify-center text-faint">
            Editing in full screen
          </button>
        ) : (
          <>
            <CanvasExcalidraw elements={p.elements} background={background} grid={grid} dark={dark} onElements={save} />
            {!editing && (
              <button
                type="button"
                aria-label={`Edit ${p.title ?? "canvas"}`}
                onClick={() => setEditing(true)}
                className="group absolute inset-0 z-10 flex cursor-pointer flex-col items-center justify-center gap-3 outline-none"
              >
                {empty && (
                  <span className="pointer-events-none flex flex-col items-center gap-2 text-center">
                    <span className="inline-flex size-10 items-center justify-center rounded-[12px] bg-hover text-muted">
                      <Shapes size={18} />
                    </span>
                    <span className="font-medium text-ink-2">Sketch ideas, flows and layouts</span>
                    <span className="text-[12px] text-faint">Click to start drawing</span>
                  </span>
                )}
                {!empty && (
                  <span className="pointer-events-none absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 translate-y-1 items-center gap-1.5 rounded-full bg-float px-3 py-1.5 text-[12px] font-medium text-ink-2 opacity-0 shadow-[0_1px_2px_rgb(0_0_0/0.06),0_4px_14px_rgb(0_0_0/0.08)] transition-[opacity,transform] duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                    <PencilSimple size={12} />
                    Click to edit
                  </span>
                )}
              </button>
            )}
          </>
        )}
      </motion.div>

      <Viewer open={full} onOpenChange={setFull} title={p.title ?? "Canvas"}>
        <div className="flex h-12 shrink-0 items-center gap-2 px-4">
          <span className="min-w-0 flex-1 truncate font-semibold">{p.title ?? "Page sketch"}</span>
          <CanvasSettings height={height} bg={bgDef.key} grid={grid} dark={dark} onChange={(patch) => setProps(block.id, patch)} hideHeight />
          <Button variant="ghost" size="icon" aria-label="Close full screen" onClick={() => setFull(false)}>
            <X size={16} />
          </Button>
        </div>
        <div className="squircle-canvas min-h-0 flex-1" style={{ background }}>
          <CanvasExcalidraw elements={p.elements} background={background} grid={grid} dark={dark} onElements={save} full />
        </div>
      </Viewer>
    </div>
  );
}

function CanvasSettings({
  height,
  bg,
  grid,
  dark,
  hideHeight,
  onChange,
}: {
  height: Height;
  bg: Bg;
  grid: boolean;
  dark: boolean;
  hideHeight?: boolean;
  onChange: (p: Partial<CanvasProps>) => void;
}) {
  return (
    <Popover>
      <Tip label="Canvas settings">
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon-sm" aria-label="Canvas settings">
            <SlidersHorizontal size={14} />
          </Button>
        </PopoverTrigger>
      </Tip>
      <PopoverContent align="end" className="flex w-[240px] flex-col gap-3.5 p-3.5">
        {!hideHeight && (
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] text-muted">Height</span>
            <div className="flex rounded-md bg-float-item p-0.5">
              {(Object.keys(HEIGHTS) as Height[]).map((h) => (
                <button
                  key={h}
                  type="button"
                  aria-pressed={h === height}
                  onClick={() => onChange({ height: h })}
                  className={cn("relative h-[26px] flex-1 rounded-sm text-[12px] font-medium transition-colors", h === height ? "text-ink" : "text-muted")}
                >
                  {h === height && <motion.span layoutId="canvas-h" transition={springLayout} className="absolute inset-0 rounded-sm bg-bg" />}
                  <span className="relative">{{ s: "Small", m: "Medium", l: "Large" }[h]}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] text-muted">Background</span>
          <div className="flex gap-1.5">
            {BACKGROUNDS.map((b) => (
              <button
                key={b.key}
                type="button"
                title={b.name}
                aria-label={b.name}
                aria-pressed={b.key === bg}
                onClick={() => onChange({ bg: b.key })}
                className="relative flex size-7 items-center justify-center rounded-lg ring-1 ring-inset ring-rule transition-transform hover:scale-110"
                style={{ background: dark ? b.dark : b.light }}
              >
                {b.key === bg && <Check size={11} weight="bold" className="text-ink-2" />}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center justify-between">
          <span className="text-[13px]">Grid</span>
          <Switch checked={grid} onCheckedChange={(v) => onChange({ grid: v })} />
        </label>
      </PopoverContent>
    </Popover>
  );
}

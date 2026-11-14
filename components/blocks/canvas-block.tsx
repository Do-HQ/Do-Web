"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { useTheme } from "next-themes";
import { motion } from "motion/react";
import { ArrowsOut, Check, SlidersHorizontal, X } from "@/components/ui/icons";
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
  const save = (elements: readonly unknown[]) => setProps(block.id, { elements });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <input
          aria-label="Canvas title"
          defaultValue={p.title ?? "Page sketch"}
          onBlur={(e) => setProps(block.id, { title: e.target.value })}
          className="-mx-1.5 min-w-0 flex-1 rounded-md bg-transparent px-1.5 py-0.5 font-semibold outline-none transition-colors hover:bg-hover-soft focus:bg-hover-soft"
        />
        <CanvasSettings height={height} bg={bgDef.key} grid={grid} dark={dark} onChange={(patch) => setProps(block.id, patch)} />
        <Tip label="Full screen">
          <Button variant="ghost" size="icon-sm" aria-label="Open canvas full screen" onClick={() => setFull(true)}>
            <ArrowsOut size={14} />
          </Button>
        </Tip>
      </div>

      <motion.div
        initial={false}
        animate={{ height: HEIGHTS[height] }}
        transition={springLayout}
        className="squircle-canvas overflow-hidden rounded-2xl"
        style={{ background }}
      >
        {/* While full screen is open, the inline copy steps aside so both never edit the same scene. */}
        {full ? (
          <button type="button" onClick={() => setFull(true)} className="flex h-full w-full items-center justify-center text-faint">
            Editing in full screen
          </button>
        ) : (
          <CanvasExcalidraw elements={p.elements} background={background} grid={grid} dark={dark} onElements={save} />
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

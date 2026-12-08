"use client";

import { AnimatePresence, Reorder, useDragControls } from "motion/react";
import { ArrowDown, ArrowUp, DotsSixVertical, DotsThree, Kanban, Plus, Shapes, Trash } from "@/components/ui/icons";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/ui/menu";
import { useProject } from "@/lib/project-store";
import type { Block } from "@/lib/types";
import { springLayout } from "@/lib/motion";
// springLayout drives block insert/remove/reorder so the page "makes room" smoothly.
import { Tip } from "@/components/ui/tooltip";
import { Kbd } from "@/components/ui/kbd";
import { SlashMenu } from "./slash-menu";
import { BriefBlock, ThreadBlock } from "./simple-blocks";
import { AgentBlock } from "./agent-block";
import { FilesBlock } from "./files-block";
import { TasksBlock } from "./tasks-block";
import { NoteBlock } from "./note-block";
import { CanvasBlock } from "./canvas-block";
import { ChartBlock } from "./chart-block";
import { Empty } from "@/components/ui/empty";

function BlockBody({ block }: { block: Block }) {
  switch (block.type) {
    case "brief":
      return <BriefBlock />;
    case "tasks":
      return <TasksBlock block={block} />;
    case "note":
      return <NoteBlock block={block} />;
    case "canvas":
      return <CanvasBlock block={block} />;
    case "agent":
      return <AgentBlock block={block} />;
    case "files":
      return <FilesBlock block={block} />;
    case "thread":
      return <ThreadBlock block={block} />;
    case "chart":
      return <ChartBlock block={block} />;
  }
}

/**
 * The page is a vertical list of blocks. Motion's Reorder gives physical,
 * spring-based dragging (started only from the grip), and layout animation
 * means inserting/removing a block smoothly pushes everything else.
 */
export function BlockList() {
  const blocks = useProject((s) => s.blocks);
  const reorder = useProject((s) => s.reorderBlocks);
  const menuAfter = useProject((s) => s.menuAfter);
  const openMenu = useProject((s) => s.openMenu);
  const last = blocks[blocks.length - 1]?.id ?? null;

  return (
    <>
      {blocks.length === 0 && (
        <Empty icon={Shapes} title="A blank canvas" className="mb-3">
          Build this page from blocks: tasks, notes, files, a chart, or an agent that runs on a schedule. Type / or use the button below.
        </Empty>
      )}
      <Reorder.Group axis="y" values={blocks} onReorder={reorder} as="div" className="flex flex-col">
        <AnimatePresence initial={false}>
          {blocks.map((b) => (
            <BlockItem key={b.id} block={b} menuOpen={menuAfter === b.id && b.id !== last} />
          ))}
        </AnimatePresence>
      </Reorder.Group>

      <button
        type="button"
        onClick={() => openMenu(last)}
        className="-ml-2.5 inline-flex h-[34px] items-center gap-2 self-start rounded-md px-2.5 text-[14px] text-faint transition-colors hover:bg-hover hover:text-ink-2"
      >
        <Plus size={14} />
        Add a block, or type <Kbd className="rounded-[5px] bg-hover px-1.5 py-px text-ink-2">/</Kbd>
      </button>
      <AnimatePresence>{menuAfter === last && menuAfter !== null && <SlashMenu key="end" afterId={last} />}</AnimatePresence>
    </>
  );
}

/** Per-block options: the same list on desktop (gutter ⋯) and touch (⋯ above the block). */
function BlockMenu({
  block,
  removable,
  children,
  open,
  onOpenChange,
}: {
  block: Block;
  removable: boolean;
  children: React.ReactNode;
  open?: boolean;
  onOpenChange?: (v: boolean) => void;
}) {
  const openMenu = useProject((s) => s.openMenu);
  const move = useProject((s) => s.moveBlock);
  const remove = useProject((s) => s.removeBlock);
  const setProps = useProject((s) => s.setBlockProps);
  const blocks = useProject((s) => s.blocks);
  const i = blocks.findIndex((b) => b.id === block.id);
  return (
    <Menu open={open} onOpenChange={onOpenChange}>
      <MenuTrigger asChild>{children}</MenuTrigger>
      <MenuContent align="start">
        <MenuItem icon={<Plus size={14} />} onSelect={() => openMenu(block.id)}>
          Add a block below
        </MenuItem>
        <MenuItem icon={<ArrowUp size={14} />} disabled={i <= 0} onSelect={() => move(block.id, -1)}>
          Move up
        </MenuItem>
        <MenuItem icon={<ArrowDown size={14} />} disabled={i >= blocks.length - 1} onSelect={() => move(block.id, 1)}>
          Move down
        </MenuItem>
        {block.type === "tasks" &&
          (["table", "board", "calendar"] as const)
            .filter((v) => (block.props?.view ?? "table") !== v)
            .map((v) => (
              <MenuItem key={v} icon={<Kanban size={14} />} onSelect={() => setProps(block.id, { view: v })}>
                Show as {v}
              </MenuItem>
            ))}
        {removable && (
          <>
            <MenuSeparator />
            <MenuItem icon={<Trash size={14} />} danger onSelect={() => remove(block.id)}>
              Remove block
            </MenuItem>
          </>
        )}
      </MenuContent>
    </Menu>
  );
}

function BlockItem({ block, menuOpen }: { block: Block; menuOpen: boolean }) {
  const controls = useDragControls();
  const openMenu = useProject((s) => s.openMenu);
  const removable = !(block.type === "brief" || block.props?.primary);

  return (
    <Reorder.Item
      value={block}
      dragListener={false}
      dragControls={controls}
      layout="position"
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.16 } }}
      transition={springLayout}
      whileDrag={{ scale: 1.01, opacity: 0.92, cursor: "grabbing" }}
      className="block-row relative mb-9 bg-bg"
      as="div"
    >
      <div className="block-gutter absolute -left-[66px] top-0 hidden items-center md:flex">
        <Tip label="Add a block below" side="left">
          <button
            type="button"
            onClick={() => openMenu(block.id)}
            aria-label="Add a block below"
            className="inline-flex size-6 items-center justify-center rounded-sm text-faint transition-colors hover:bg-hover hover:text-ink-2"
          >
            <Plus size={14} />
          </button>
        </Tip>
        <BlockMenu block={block} removable={removable}>
          <button
            type="button"
            aria-label="Block options"
            className="inline-flex size-6 items-center justify-center rounded-sm text-faint transition-colors hover:bg-hover hover:text-ink-2 data-[state=open]:bg-hover data-[state=open]:text-ink"
          >
            <DotsThree size={16} weight="bold" />
          </button>
        </BlockMenu>
        <Tip label="Drag to move" side="left">
          <button
            type="button"
            aria-label="Drag to move block"
            onPointerDown={(e) => {
              controls.start(e);
              e.preventDefault();
            }}
            className="inline-flex h-6 w-4 cursor-grab touch-none items-center justify-center rounded-sm text-ghost transition-colors hover:bg-hover active:cursor-grabbing"
          >
            <DotsSixVertical size={14} weight="bold" />
          </button>
        </Tip>
      </div>

      {/* Touch screens have no hover gutter: a small menu sits in the gap above the block. */}
      <div className="absolute -top-8 right-0 md:hidden">
        <BlockMenu block={block} removable={removable}>
          <button type="button" aria-label="Block options" className="inline-flex size-8 items-center justify-center rounded-md text-ghost active:bg-hover">
            <DotsThree size={18} weight="bold" />
          </button>
        </BlockMenu>
      </div>

      <BlockBody block={block} />

      <AnimatePresence>{menuOpen && <SlashMenu key="menu" afterId={block.id} />}</AnimatePresence>
    </Reorder.Item>
  );
}

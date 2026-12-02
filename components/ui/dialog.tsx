"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { AnimatePresence, motion, type PanInfo } from "motion/react";
import { X } from "@/components/ui/icons";
import { springSoft } from "@/lib/motion";
import { useIsPhone } from "@/hooks/use-media";
import { cn } from "@/lib/utils";

/*
  Modal and Sheet share one pattern: Radix handles focus, Escape and
  accessibility; Motion handles enter/exit so closing animates too.
  The scrim is the only thing that separates the surface from the page
  (no borders, no drop shadows).
*/

function Scrim() {
  return (
    <DialogPrimitive.Overlay asChild forceMount>
      <motion.div
        className="fixed inset-0 z-40 bg-[rgb(20_20_20/0.18)] backdrop-blur-[2px] dark:bg-[rgb(0_0_0/0.5)]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
      />
    </DialogPrimitive.Overlay>
  );
}

type BaseProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Visually hide the title (it is still announced). */
  hideTitle?: boolean;
  description?: string;
  children: React.ReactNode;
  className?: string;
};

function Head({ title, hideTitle, description }: Pick<BaseProps, "title" | "hideTitle" | "description">) {
  return (
    <>
      <DialogPrimitive.Title className={cn("text-[17px] font-semibold tracking-[-0.01em]", hideTitle && "sr-only")}>{title}</DialogPrimitive.Title>
      {description ? (
        <DialogPrimitive.Description className={cn("mt-1 text-muted", hideTitle && "sr-only")}>{description}</DialogPrimitive.Description>
      ) : (
        <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
      )}
    </>
  );
}

export function CloseButton({ className }: { className?: string }) {
  return (
    <DialogPrimitive.Close
      aria-label="Close"
      className={cn("inline-flex size-8 items-center justify-center rounded-md text-muted transition-colors hover:bg-hover hover:text-ink", className)}
    >
      <X size={16} />
    </DialogPrimitive.Close>
  );
}

/** Centered modal. On phones it rises from the bottom instead. */
export function Modal({ open, onOpenChange, title, hideTitle, description, children, className }: BaseProps) {
  const phone = useIsPhone();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <Scrim />
            <DialogPrimitive.Content asChild forceMount>
              <motion.div
                initial={phone ? { y: "100%" } : { opacity: 0, scale: 0.97, y: 8 }}
                animate={phone ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
                exit={phone ? { y: "100%" } : { opacity: 0, scale: 0.98, y: 4 }}
                transition={springSoft}
                className={cn(
                  "fixed z-50 flex flex-col bg-bg outline-none",
                  phone
                    ? "inset-x-0 bottom-0 max-h-[92svh] rounded-t-[20px] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3"
                    : "left-1/2 top-[12vh] w-[min(520px,calc(100vw-32px))] -translate-x-1/2 rounded-[18px] p-5",
                  className,
                )}
              >
                {phone && <span aria-hidden className="mx-auto mb-3 h-1 w-9 rounded-full bg-track" />}
                {hideTitle ? (
                  // No visible header: the title is still announced, and the content brings its own close or cancel.
                  <Head title={title} hideTitle description={description} />
                ) : (
                  <div className="mb-4 flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <Head title={title} description={description} />
                    </div>
                    <CloseButton className="-mr-1.5 -mt-1" />
                  </div>
                )}
                <div className="min-h-0 overflow-y-auto">{children}</div>
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

/**
 * Side sheet on desktop (slides from the right, or left for navigation),
 * bottom sheet on phones that can be dragged down to dismiss.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  hideTitle = true,
  description,
  children,
  className,
  side = "right",
  header,
  footer,
}: BaseProps & { side?: "right" | "left"; header?: React.ReactNode; footer?: React.ReactNode }) {
  const phone = useIsPhone();
  const bottom = phone && side === "right";

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onOpenChange(false);
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <Scrim />
            <DialogPrimitive.Content asChild forceMount aria-describedby={undefined}>
              <motion.div
                initial={bottom ? { y: "100%" } : { x: side === "right" ? "100%" : "-100%" }}
                animate={bottom ? { y: 0 } : { x: 0 }}
                exit={bottom ? { y: "100%" } : { x: side === "right" ? "100%" : "-100%" }}
                transition={springSoft}
                drag={bottom ? "y" : false}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0, bottom: 0.6 }}
                onDragEnd={bottom ? onDragEnd : undefined}
                className={cn(
                  "fixed z-50 flex flex-col bg-bg outline-none",
                  bottom
                    ? "inset-x-0 bottom-0 h-[92svh] rounded-t-[20px]"
                    : side === "right"
                      ? "inset-y-0 right-0 w-[min(600px,100vw)]"
                      : "inset-y-0 left-0 w-[min(300px,86vw)]",
                  className,
                )}
              >
                {bottom && <span aria-hidden className="mx-auto mt-2.5 h-1 w-9 shrink-0 rounded-full bg-track" />}
                <Head title={title} hideTitle={hideTitle} description={description} />
                {header}
                {/* Stop presses here before the sheet's drag-to-dismiss sees them, but after the content has
                    (in the capture phase it would also swallow menus, which open on pointer down). */}
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" onPointerDown={(e) => e.stopPropagation()}>
                  {children}
                </div>
                {footer && <div className="shrink-0">{footer}</div>}
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

/**
 * Near full-screen surface for looking at one thing closely (files, a canvas).
 * The caller draws its own header; the title is announced but hidden.
 */
export function Viewer({ open, onOpenChange, title, children, className }: Omit<BaseProps, "hideTitle" | "description">) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <DialogPrimitive.Portal forceMount>
            <Scrim />
            <DialogPrimitive.Content
              asChild
              forceMount
              aria-describedby={undefined}
              onOpenAutoFocus={(e) => {
                // Focus the surface itself so the first toolbar button (and its tooltip) doesn't light up on open.
                e.preventDefault();
                (e.currentTarget as HTMLElement | null)?.focus();
              }}
            >
              <motion.div
                tabIndex={-1}
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={springSoft}
                className={cn("fixed inset-0 z-50 flex flex-col overflow-hidden bg-bg outline-none sm:inset-3 sm:rounded-[18px] lg:inset-5", className)}
              >
                <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
                {children}
              </motion.div>
            </DialogPrimitive.Content>
          </DialogPrimitive.Portal>
        )}
      </AnimatePresence>
    </DialogPrimitive.Root>
  );
}

"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import type { PDFDocumentLoadingTask, PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import { cn } from "@/lib/utils";

type Pdfjs = typeof import("pdfjs-dist");
let lib: Promise<Pdfjs> | null = null;

/** pdf.js, loaded the first time a PDF is opened, with one shared worker. */
function loadPdfjs() {
  lib ??= import("pdfjs-dist").then((m) => {
    m.GlobalWorkerOptions.workerPort = new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
    return m;
  });
  return lib;
}

type Size = { w: number; h: number };
export type PdfInfo = { page: number; pages: number };

/**
 * A PDF drawn by us, page by page, so it looks like the rest of the app
 * instead of the browser's own viewer. Pages render as they come near the
 * screen and redraw sharply after zooming.
 */
export function PdfPages({
  url,
  zoom,
  onInfo,
  fallback,
}: {
  url: string;
  zoom: number;
  onInfo?: (i: PdfInfo) => void;
  fallback: ReactNode;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [sizes, setSizes] = useState<Size[]>([]);
  const [failed, setFailed] = useState(false);
  const [avail, setAvail] = useState(0);
  const page = useRef(1);
  const ratio = useRef(0);

  useEffect(() => {
    let live = true;
    let loading: PDFDocumentLoadingTask | null = null;
    loadPdfjs()
      .then((p) => {
        loading = p.getDocument({ url, withCredentials: true });
        return loading.promise;
      })
      .then(async (loaded) => {
        if (!live) return;
        const s = await Promise.all(
          Array.from({ length: loaded.numPages }, (_, i) =>
            loaded.getPage(i + 1).then((pg) => {
              const v = pg.getViewport({ scale: 1 });
              return { w: v.width, h: v.height };
            }),
          ),
        );
        if (!live) return;
        setSizes(s);
        setDoc(loaded);
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      // Closing the loading task also frees the document.
      void (loading as PDFDocumentLoadingTask | null)?.destroy();
    };
  }, [url]);

  useEffect(() => {
    if (sizes.length) onInfo?.({ page: 1, pages: sizes.length });
  }, [sizes.length, onInfo]);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setAvail(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Fit the width (leaving room for the previous / next arrows), then zoom.
  const base = Math.min(860, Math.max(240, avail - (avail >= 640 ? 176 : 32)));
  const width = Math.round(base * zoom);

  // Stay on the same spot of the document while zooming.
  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && ratio.current) el.scrollTop = ratio.current * el.scrollHeight;
  }, [width]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    ratio.current = el.scrollTop / el.scrollHeight;
    const y = el.scrollTop + el.clientHeight / 3;
    let n = 1;
    for (const c of el.querySelectorAll<HTMLElement>("[data-page]")) if (c.offsetTop <= y) n = Number(c.dataset.page);
    if (n !== page.current) {
      page.current = n;
      onInfo?.({ page: n, pages: sizes.length });
    }
  };

  if (failed) return <>{fallback}</>;

  return (
    <div ref={scroller} onScroll={onScroll} className="relative h-full w-full overflow-auto overscroll-contain [scrollbar-width:thin]">
      <div className="flex w-max min-w-full flex-col items-center gap-4 px-4 py-6 sm:py-8">
        {doc && avail > 0
          ? sizes.map((s, i) => <PdfPage key={i} doc={doc} num={i + 1} size={s} width={width} root={scroller} />)
          : <div aria-label="Opening" className="animate-pulse rounded-[6px] bg-bg" style={{ width: base, height: Math.round(base * 1.294) }} />}
      </div>
    </div>
  );
}

function PdfPage({ doc, num, size, width, root }: { doc: PDFDocumentProxy; num: number; size: Size; width: number; root: RefObject<HTMLDivElement | null> }) {
  const height = Math.round((width * size.h) / size.w);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState(false);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { root: root.current, rootMargin: "800px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [root]);

  useEffect(() => {
    if (!near) return;
    let live = true;
    let task: RenderTask | null = null;
    // A short wait so a run of zoom clicks draws once.
    const t = setTimeout(async () => {
      const pg = await doc.getPage(num);
      if (!live) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      const viewport = pg.getViewport({ scale: (width / size.w) * dpr });
      // Draw off screen, then swap, so a zoom never flashes an empty page.
      const off = document.createElement("canvas");
      off.width = Math.floor(viewport.width);
      off.height = Math.floor(viewport.height);
      task = pg.render({ canvas: off, canvasContext: off.getContext("2d")!, viewport });
      try {
        await task.promise;
      } catch {
        return;
      }
      const c = canvas.current;
      if (!live || !c) return;
      c.width = off.width;
      c.height = off.height;
      c.getContext("2d")!.drawImage(off, 0, 0);
      setDrawn(true);
    }, 60);
    return () => {
      live = false;
      clearTimeout(t);
      task?.cancel();
    };
  }, [near, width, doc, num, size.w]);

  return (
    <div ref={box} data-page={num} role="img" aria-label={`Page ${num}`} className="relative shrink-0 overflow-hidden rounded-[6px] bg-white" style={{ width, height }}>
      <canvas ref={canvas} className={cn("block size-full transition-opacity duration-200", drawn ? "opacity-100" : "opacity-0")} />
    </div>
  );
}

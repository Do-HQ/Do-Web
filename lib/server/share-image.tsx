import "server-only";
import { isValidElement, type ReactNode } from "react";
import { ImageResponse } from "next/og";
import { CoverPattern } from "@/components/marketing/cover-art";

/*
  The picture shown when a Squircle link is shared (Slack, X, iMessage,
  LinkedIn, WhatsApp). One layout for every page: who it's from and what the
  page is on the left, and on the right the same squircle cover the blog
  draws, so a shared post looks like the post.

  These images are drawn without the site's stylesheet, so every style is
  written out here, and only flex layouts work.
*/

export const shareSize = { width: 1200, height: 630 };
export const shareType = "image/png";

const INK = "#1b1b1b";
const MUTED = "#6f6d68";
const PAPER = "#ffffff";

/** Turns the cover's drawing into SVG text, so it can be placed as a picture. */
function svgText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node).replace(/&/g, "&amp;").replace(/</g, "&lt;");
  if (Array.isArray(node)) return node.map(svgText).join("");
  if (!isValidElement(node)) return "";
  const { type, props } = node as { type: unknown; props: Record<string, unknown> };
  if (typeof type === "function") return svgText((type as (p: unknown) => ReactNode)(props));
  if (typeof type !== "string") return svgText(props.children as ReactNode); // a fragment
  const attrs = Object.entries(props)
    .filter(([k, v]) => k !== "children" && k !== "key" && (typeof v === "string" || typeof v === "number"))
    .map(([k, v]) => ` ${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}="${String(v).replace(/&/g, "&amp;").replace(/"/g, "&quot;")}"`)
    .join("");
  return `<${type}${attrs}>${svgText(props.children as ReactNode)}</${type}>`;
}

/** The cover for this address, cropped to fill a box of the given size. */
function coverPicture(slug: string, width: number, height: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice">${svgText(<CoverPattern slug={slug} />)}</svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

type Font = { name: string; data: ArrayBuffer; weight: 400 | 500 | 600; style: "normal" };

/**
 * The site's own typefaces, fetched once from Google Fonts and kept. If that
 * fails the image is still drawn, in the built-in typeface.
 */
const fonts = new Map<string, Promise<Font | null>>();
function font(name: "Geist" | "Besley", weight: Font["weight"]): Promise<Font | null> {
  const key = `${name}-${weight}`;
  if (!fonts.has(key)) {
    const load = (async (): Promise<Font | null> => {
      try {
        // Asked for without a browser's name, Google answers with a TrueType file, which is what the drawing code reads.
        const css = await fetch(`https://fonts.googleapis.com/css2?family=${name}:wght@${weight}`, { signal: AbortSignal.timeout(4000) }).then((r) => (r.ok ? r.text() : ""));
        const url = /src:\s*url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)\s*format\('(truetype|opentype)'\)/.exec(css)?.[1];
        if (!url) return null;
        const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
        return res.ok ? { name, data: await res.arrayBuffer(), weight, style: "normal" } : null;
      } catch {
        return null;
      }
    })();
    fonts.set(key, load);
    // A failure isn't kept, so the next image tries again.
    void load.then((f) => f === null && fonts.delete(key));
  }
  return fonts.get(key)!;
}

export type ShareImage = {
  /** The small line above the title, like "Blog · Product". */
  kicker?: string;
  title: string;
  /** The line under the title, like the author and date. */
  note?: string;
  /** Decides the cover: a post's own address gives the post's own cover. */
  cover: string;
  /** Blog posts set their title in the blog's serif. */
  serif?: boolean;
};

/** Draws the share picture. */
export async function shareImage({ kicker, title, note, cover, serif }: ShareImage) {
  const loaded = (await Promise.all([font("Geist", 500), font("Geist", 600), serif ? font("Besley", 400) : null])).filter((f): f is Font => f !== null);
  const has = (name: string) => loaded.some((f) => f.name === name);
  const sans = has("Geist") ? "Geist" : undefined;
  const display = serif && has("Besley") ? "Besley" : sans;
  const shown = title.length > 110 ? `${title.slice(0, 108).trimEnd()}…` : title;
  // Long titles step down so they stay inside four lines.
  const big = serif ? (shown.length > 70 ? 50 : shown.length > 40 ? 58 : 68) : shown.length > 60 ? 54 : 66;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PAPER, color: INK, fontFamily: sans }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 692, padding: "60px 28px 60px 64px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <svg width="40" height="40" viewBox="0 0 24 24">
              <path d="M12 3c6.5 0 9 2.5 9 9s-2.5 9-9 9-9-2.5-9-9 2.5-9 9-9z" fill="#e8692a" />
            </svg>
            <span style={{ fontSize: 30, fontWeight: 600, letterSpacing: -0.8 }}>Squircle</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {kicker && <span style={{ fontSize: 24, fontWeight: 500, color: MUTED, marginBottom: 18 }}>{kicker}</span>}
            <span style={{ fontFamily: display, fontSize: big, fontWeight: display === "Besley" ? 400 : 600, lineHeight: 1.08, letterSpacing: display === "Besley" ? -1 : -2 }}>{shown}</span>
            {note && <span style={{ fontSize: 24, fontWeight: 500, color: MUTED, marginTop: 26 }}>{note}</span>}
          </div>
        </div>
        <div style={{ display: "flex", width: 508, padding: "28px 28px 28px 0" }}>
          {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
          <img src={coverPicture(cover, 480, 574)} width={480} height={574} style={{ borderRadius: 30 }} />
        </div>
      </div>
    ),
    { ...shareSize, fonts: loaded.length ? loaded : undefined },
  );
}

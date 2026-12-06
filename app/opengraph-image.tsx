import { ImageResponse } from "next/og";

// The picture shown when a Squircle link is shared (Slack, X, iMessage, LinkedIn).
export const alt = "Squircle: a workspace where people and AI agents work together";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 80, background: "#ffffff", color: "#1a1a1a" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
          <svg width="72" height="72" viewBox="0 0 24 24">
            <path d="M12 3c6.5 0 9 2.5 9 9s-2.5 9-9 9-9-2.5-9-9 2.5-9 9-9z" fill="#e8692a" />
          </svg>
          <span style={{ fontSize: 48, fontWeight: 700, letterSpacing: -1 }}>Squircle</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <span style={{ fontSize: 68, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05, maxWidth: 960 }}>Agents do the work. You make the calls.</span>
          <span style={{ fontSize: 30, color: "#6b6b6b", maxWidth: 900 }}>A workspace where people and AI agents work together, with every step and approval in one place.</span>
        </div>
      </div>
    ),
    size,
  );
}

import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

/**
 * Content Security Policy: what the page may load and talk to.
 * - Everything comes from our own origin. The browser only ever talks to
 *   this Next.js server (the API sits behind it), so connect-src is 'self'.
 * - 'unsafe-inline' scripts are needed by Next's inline bootstrap until we add
 *   per-request nonces; 'unsafe-eval' only in development (hot reload).
 * - Fonts: next/font self-hosts Geist; the canvas (Excalidraw) loads its
 *   hand-drawn fonts from a CDN.
 * - blob: covers file previews (PDF, video, images) made from your uploads.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data: https://esm.sh https://unpkg.com",
  `connect-src 'self'${dev ? " ws: wss:" : ""}`,
  "media-src 'self' blob:",
  "frame-src 'self' blob:",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(dev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // HTTPS only, for two years, including subdomains (production only: local dev is plain http).
  ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" }]),
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The microphone is for dictating in the jotter, and only on our own pages (no embedded frame gets it).
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Tree-shake icon and motion imports so only what we use ships.
    optimizePackageImports: ["@hugeicons/core-free-icons", "@hugeicons/react", "motion"],
  },
  // Squiggle was called Jotter: old links still land.
  async redirects() {
    return [
      { source: "/jotter", destination: "/squiggle", permanent: true },
      { source: "/jotter/:id", destination: "/squiggle/:id", permanent: true },
    ];
  },
  async headers() {
    return [
      // Every page, except file contents, which set their own stricter policy
      // (they must be frameable by our own file viewer).
      { source: "/:path((?!api/files/).*)", headers: securityHeaders },
      {
        source: "/api/files/:path*",
        headers: securityHeaders.filter((h) => h.key !== "Content-Security-Policy" && h.key !== "X-Frame-Options"),
      },
      // API responses through our server are never cached anywhere, except photos,
      // whose URL changes with the photo (they set their own private, long cache).
      { source: "/api/:path((?!avatars/|files/).*)", headers: [{ key: "Cache-Control", value: "no-store" }] },
    ];
  },
};

export default nextConfig;

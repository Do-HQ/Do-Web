import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
// Only code diffs use it.
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  preload: false,
});

const name = "Squircle";
const description =
  "A workspace where people and AI agents work together: agents do the work, show it, and ask before anything important.";

// Where the app is served, so share images and canonical links are absolute.
// Server-only; set SQUIRCLE_APP_URL in production (like https://app.squircle.app).
const appUrl = process.env.SQUIRCLE_APP_URL || "http://localhost:3200";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: { default: name, template: `%s · ${name}` },
  description,
  applicationName: name,
  keywords: ["project management", "AI agents", "workspace", "tasks", "Claude", "team collaboration"],
  authors: [{ name }],
  creator: name,
  publisher: name,
  category: "productivity",
  openGraph: {
    type: "website",
    siteName: name,
    title: name,
    description,
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
    title: name,
    description,
  },
  appleWebApp: { capable: true, title: name, statusBarStyle: "default" },
  // iOS turns numbers and addresses into links; this app shows plenty of both.
  formatDetection: { telephone: false, email: false, address: false },
  robots: { index: true, follow: true },
  // Icons come from app/icon.svg, app/apple-icon.png and app/favicon.ico; the
  // share image from app/opengraph-image.tsx; the manifest from app/manifest.ts.
};

// Next writes this as the viewport meta tag. (A hand-written <meta> in the
// layout lands outside <head>, next to Next's own tag, so it doesn't apply.)
export async function generateViewport(): Promise<Viewport> {
  // iPhone and iPad zoom into any input whose text is under 16px when it's
  // tapped. maximum-scale=1 stops that, and Safari still lets people pinch to
  // zoom. Android doesn't zoom into inputs, but there it would block pinch
  // zoom, so it's only sent to iOS.
  const ua = (await headers()).get("user-agent") ?? "";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && /Mobile/.test(ua));
  return {
    width: "device-width",
    initialScale: 1,
    ...(ios ? { maximumScale: 1 } : {}),
    // Lets content use the notch and home-bar areas; the app pads with env(safe-area-inset-*).
    viewportFit: "cover",
    // The on-screen keyboard shrinks the page instead of covering inputs.
    interactiveWidget: "resizes-content",
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: "#ffffff" },
      { media: "(prefers-color-scheme: dark)", color: "#141414" },
    ],
    colorScheme: "light dark",
  };
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable}`}
    >
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

"use client";

import { Geist } from "next/font/google";
import { ErrorScreen } from "@/components/system/error-screen";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

/** The last line of defence: when even the app's frame fails to load. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en" className={geist.variable}>
      <body>
        <ErrorScreen error={error} reset={reset} />
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import "./globals.css";

export const metadata: Metadata = {
  title: `${SITE_NAME} — ${SITE_TAGLINE}`,
  description:
    "Practice residency match interviews and get specific, evidence-linked feedback. Pilot users get one full session with the entire feature set.",
};

/** Root shell only; public pages add the top header/footer via
 * (public)/layout, signed-in pages add the sidebar via (app)/layout. */
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">Skip to main content</a>
        {children}
      </body>
    </html>
  );
}

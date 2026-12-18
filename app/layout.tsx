import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SITE_NAME, SITE_TAGLINE } from "@/lib/site";
import "./globals.css";
import { getLocale } from "@/lib/i18n/server";
import { LocaleProvider } from "@/components/LocaleProvider";

export const metadata: Metadata = {
  title: `${SITE_NAME} — ${SITE_TAGLINE}`,
  description:
    "Practice residency match interviews and get specific, evidence-linked feedback. Pilot users get one full session with the entire feature set.",
};

/** Root shell only; public pages add the top header/footer via
 * (public)/layout, signed-in pages add the sidebar via (app)/layout. */
export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale}>
      <body>
        <a href="#main" className="skip-link">{locale === "zh-Hant" ? "跳至主要內容" : "Skip to main content"}</a>
        <LocaleProvider locale={locale}>{children}</LocaleProvider>
      </body>
    </html>
  );
}

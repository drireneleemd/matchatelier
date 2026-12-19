import type { ReactNode } from "react";
import SiteFooter from "@/components/SiteFooter";
import SiteHeader from "@/components/SiteHeader";
import { getLocale } from "@/lib/i18n/server";

export default async function PublicLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  return (
    <>
      <SiteHeader locale={locale} />
      <main id="main" className="container">{children}</main>
      <SiteFooter />
    </>
  );
}

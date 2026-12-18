import { CoachingCopy } from "@/components/CoachingCopy";
import Link from "next/link";
import { SITE_NAME } from "@/lib/site";
import { getLocale } from "@/lib/i18n/server";
import PublicLanguageSwitch from "@/components/PublicLanguageSwitch";

/** Public header (CEO 2026-12-17): brand + Sign in + Get started only.
 * App navigation (Dashboard / Mock Interview / ...) exists only after
 * login, in the sidebar shell. */
export default async function SiteHeader() {
  const locale = await getLocale();
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label={`${SITE_NAME} home`}>
          <span className="brand-mark" aria-hidden="true">M</span><span>{SITE_NAME}</span>
        </Link>
        <div className="header-actions">
          <PublicLanguageSwitch locale={locale} />
          <Link href="/login" className="nav-link"><CoachingCopy text="Sign in" /></Link>
          <Link href="/signup" className="button-link"><CoachingCopy text="Get started" /></Link>
        </div>
      </div>
    </header>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import NavLinks from "@/components/NavLinks";
import { FEEDBACK_LANGUAGES, SITE_NAME } from "@/lib/site";

export default function SiteHeader() {
  const pathname = usePathname() ?? "/";
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand" aria-label={`${SITE_NAME} home`}>
          {SITE_NAME}
        </Link>
        <nav aria-label="Primary">
          <NavLinks pathname={pathname} />
        </nav>
        <Link href="/login" className="nav-link">Sign in</Link>
        <div className="lang-toggle">
          <label htmlFor="feedback-language">Feedback language</label>
          <select id="feedback-language" disabled aria-describedby="lang-note">
            {FEEDBACK_LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>{l.label}</option>
            ))}
          </select>
          <span id="lang-note" className="visually-hidden">
            Feedback language is chosen at onboarding.
          </span>
        </div>
      </div>
    </header>
  );
}

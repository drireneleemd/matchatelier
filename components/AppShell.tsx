"use client";

import { useMessages } from "./LocaleProvider";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { isCurrent } from "@/components/NavLinks";
import { APP_NAV_ITEMS, SITE_NAME } from "@/lib/site";

/** Signed-in app shell matching the CEO-approved mockup: deep navy
 * sidebar, teal active nav, upgrade card pinned at the bottom.
 * Paid plans are not live yet, so the upgrade button is honestly
 * disabled — no fake checkout. */
export default function AppShell({ children }: { children: ReactNode }) {
  const t = useMessages();
  const navLabels: Record<string, string> = { "/dashboard": t.dashboard, "/practice": t.practice, "/feedback": t.feedback, "/settings": t.settings };
  const pathname = usePathname() ?? "/dashboard";
  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <Link href="/dashboard" className="app-brand" aria-label={`${SITE_NAME} ${t.dashboard}`}>
          <span aria-hidden="true" className="app-brand-mark">🎙</span>
          <span>
            {SITE_NAME}
            <small>{t.subtitle}</small>
          </span>
        </Link>
        <nav aria-label={t.app}>
          <ul className="app-nav-list">
            {APP_NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="app-nav-link"
                  aria-current={isCurrent(item.href, pathname) ? "page" : undefined}
                >
                  <span aria-hidden="true">{item.icon}</span> {navLabels[item.href] ?? item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <section className="upgrade-card" aria-labelledby="upgrade-heading">
          <h2 id="upgrade-heading">✚ {t.upgrade}</h2>
          <p>
            {t.upgradeBody}
          </p>
          <button type="button" disabled aria-disabled="true">
            {t.upgradeButton} →
          </button>
          <p className="upgrade-note">{t.paidUnavailable}</p>
        </section>
      </aside>
      <main id="main" className="app-main">{children}</main>
    </div>
  );
}

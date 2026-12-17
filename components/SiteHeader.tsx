"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import NavLinks from "@/components/NavLinks";
import { SITE_NAME } from "@/lib/site";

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
        <div className="header-actions">
          <Link href="/login" className="nav-link">Sign in</Link>
          <Link href="/signup" className="button-link">Get started</Link>
        </div>
      </div>
    </header>
  );
}

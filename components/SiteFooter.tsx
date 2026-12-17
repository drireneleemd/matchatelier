import Link from "next/link";
import { NAV_ITEMS, SITE_NAME } from "@/lib/site";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <p>
          <strong>{SITE_NAME}</strong> — practice residency interviews, get
          feedback in English or 繁體中文, and refine your story. No Match
          guarantee; coaching only.
        </p>
        <nav aria-label="Footer">
          <ul className="nav-list">
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="nav-link">{item.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </footer>
  );
}

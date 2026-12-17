/** Active-route helper for the signed-in sidebar (AppShell). Public
 * pages have no app nav (CEO 2026-12-17). */
export function isCurrent(href: string, pathname: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

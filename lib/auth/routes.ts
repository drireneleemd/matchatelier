/** Protected-route decision logic (B03), pure and unit-tested. */
export const PROTECTED_PATHS = ["/dashboard", "/practice", "/feedback", "/story", "/onboarding", "/settings"] as const;

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
/** Only allow internal relative redirect targets (no open redirect). */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  return next;
}
export type RouteDecision =
  | { action: "allow" }
  | { action: "redirect"; to: string };

export function decideRouteAccess(
  pathname: string,
  state: { configured: boolean; authenticated: boolean },
): RouteDecision {
  if (!isProtectedPath(pathname)) return { action: "allow" };
  if (!state.configured)
    return { action: "redirect", to: `/login?error=auth-not-configured&next=${encodeURIComponent(pathname)}` };
  if (!state.authenticated)
    return { action: "redirect", to: `/login?next=${encodeURIComponent(pathname)}` };
  return { action: "allow" };
}

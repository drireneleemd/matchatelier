/** Site shell configuration. Single source for nav + workspaces.
 * User-facing copy only — no internal roadmap/milestone labels (CEO
 * feedback 2026-12-17). App nav mirrors the CEO-approved mockup:
 * Dashboard, Mock Interview, Feedback History, Settings. */

export interface NavItem { href: string; label: string; icon: string }
export interface Workspace {
  href: string; label: string; tagline: string; emptyState: string;
}

export const SITE_NAME = "MatchAtelier";
export const SITE_TAGLINE = "AI residency match interview coach";

/** Signed-in app sidebar navigation (mockup-aligned). */
export const APP_NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "⌂" },
  { href: "/practice", label: "Mock Interview", icon: "🎙" },
  { href: "/feedback", label: "Feedback History", icon: "▥" },
  { href: "/settings", label: "Settings", icon: "⚙" },
];

/** Public header/footer carry no app tabs (CEO 2026-12-17): brand +
 * Sign in + Get started only; app nav exists only after login. */

export const WORKSPACES: Workspace[] = [
  {
    href: "/practice", label: "Mock Interview",
    tagline: "Record up to 6 answers or 30 recorded minutes, whichever comes first; no per-answer time limit.",
    emptyState: "Your practice sessions will appear here.",
  },
  {
    href: "/feedback", label: "Feedback History",
    tagline: "Per-answer feedback plus a comprehensive summary of your session.",
    emptyState: "Feedback from your sessions will appear here.",
  },
  {
    href: "/story", label: "Story Bank",
    tagline: "Build your story bank so answers stay specific, honest, and yours.",
    emptyState: "Your stories will appear here.",
  },
];

/** Feedback languages; chosen at onboarding and editable in account
 * settings (/settings) — not a landing-page control. Codes match the
 * profiles.feedback_language check constraint. */
export const FEEDBACK_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "zh-Hant", label: "繁體中文" },
] as const;

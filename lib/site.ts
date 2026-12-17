/** Site shell configuration. Single source for nav + workspaces.
 * User-facing copy only — no internal roadmap/milestone labels (CEO
 * feedback 2026-12-17). */

export interface NavItem { href: string; label: string }
export interface Workspace {
  href: string; label: string; tagline: string; emptyState: string;
}

export const SITE_NAME = "MatchAtelier";
export const SITE_TAGLINE = "AI residency match interview coach";

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/practice", label: "Practice" },
  { href: "/feedback", label: "Feedback" },
  { href: "/story", label: "Story" },
  { href: "/settings", label: "Settings" },
];

export const WORKSPACES: Workspace[] = [
  {
    href: "/practice", label: "Practice",
    tagline: "Answer residency interview questions in a full session, at your pace.",
    emptyState: "Your practice sessions will appear here.",
  },
  {
    href: "/feedback", label: "Feedback",
    tagline: "Per-answer feedback plus a comprehensive summary of your session.",
    emptyState: "Feedback from your sessions will appear here.",
  },
  {
    href: "/story", label: "Story",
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

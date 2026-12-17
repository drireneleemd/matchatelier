/** Site shell configuration (B01). Single source for nav + workspaces. */

export interface NavItem { href: string; label: string }
export interface Workspace {
  href: string; label: string; tagline: string;
  milestone: string; status: string;
}

export const SITE_NAME = "MatchAtelier";
export const SITE_TAGLINE = "AI residency match interview coach";

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home" },
  { href: "/practice", label: "Practice" },
  { href: "/feedback", label: "Feedback" },
  { href: "/story", label: "Story" },
];

export const WORKSPACES: Workspace[] = [
  {
    href: "/practice", label: "Practice",
    tagline: "Answer residency interview questions in a full session, at your pace.",
    milestone: "M2", status: "Coming in M2 — first complete text-practice slice.",
  },
  {
    href: "/feedback", label: "Feedback",
    tagline: "Per-answer feedback plus a comprehensive summary, in English or 繁體中文.",
    milestone: "M2", status: "Coming in M2 with the first practice slice; coaching quality deepens in M3.",
  },
  {
    href: "/story", label: "Story",
    tagline: "Build your story bank so answers stay specific, honest, and yours.",
    milestone: "M3", status: "Coming in M3 — Story and coaching quality.",
  },
];

/** Feedback languages planned for launch; selectable at onboarding (B03). */
export const FEEDBACK_LANGUAGES = [
  { code: "en", label: "English" },
  { code: "zh-TW", label: "繁體中文" },
] as const;

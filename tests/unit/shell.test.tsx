import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { isCurrent } from "@/components/NavLinks";
import SiteHeader from "@/components/SiteHeader";
import LockedFeatureCard from "@/components/LockedFeatureCard";
import WorkspacePlaceholder from "@/components/WorkspacePlaceholder";
import SiteFooter from "@/components/SiteFooter";
import Dashboard from "@/components/Dashboard";
import HomePage from "@/app/(public)/page";
import FeedbackPreview from "@/components/FeedbackPreview";
import {
  APP_NAV_ITEMS, FEEDBACK_LANGUAGES, WORKSPACES,
} from "@/lib/site";

describe("site shell config (mockup-aligned)", () => {
  it("app sidebar nav matches the mockup", () => {
    expect(APP_NAV_ITEMS.map((i) => i.label)).toEqual([
      "Dashboard", "Mock Interview", "Feedback History", "Settings",
    ]);
    expect(APP_NAV_ITEMS.map((i) => i.href)).toEqual([
      "/dashboard", "/practice", "/feedback", "/settings",
    ]);
    expect(WORKSPACES.map((w) => w.label)).toEqual([
      "Mock Interview", "Feedback History", "Story Bank",
    ]);
  });
  it("workspace copy has no internal milestone/roadmap labels", () => {
    for (const w of WORKSPACES) {
      expect(`${w.tagline} ${w.emptyState}`).not.toMatch(/\bM[0-9]+\b|Coming in|milestone/i);
      expect(w.emptyState).toMatch(/will appear here/);
    }
  });
  it("feedback languages are English and Traditional Chinese", () => {
    expect(FEEDBACK_LANGUAGES.map((l) => l.code)).toEqual(["en", "zh-Hant"]);
  });
  it("isCurrent marks only the active route", () => {
    expect(isCurrent("/", "/")).toBe(true);
    expect(isCurrent("/", "/practice")).toBe(false);
    expect(isCurrent("/practice", "/practice")).toBe(true);
    expect(isCurrent("/dashboard", "/practice")).toBe(false);
  });
});

describe("shell components render accessibly", () => {
  it("public header has brand + Sign in + Get started, no app tabs", () => {
    const html = renderToString(<SiteHeader locale="en" />);
    expect(html).toContain("MatchAtelier");
    expect(html).toContain('href="/login"');
    expect(html).toContain('href="/signup"');
    for (const tab of ["Dashboard", "Mock Interview", "Feedback History", "Story", "Settings", "Home"])
      expect(html).not.toContain(`>${tab}<`);
    for (const href of ["/dashboard", "/practice", "/feedback", "/story", "/settings"])
      expect(html).not.toContain(`href="${href}"`);
  });
  it("public footer has no app tabs", () => {
    const html = renderToString(<SiteFooter />);
    for (const href of ["/dashboard", "/practice", "/feedback", "/story", "/settings"])
      expect(html).not.toContain(`href="${href}"`);
  });
  it("landing preserves honest availability and no unrestricted free-account promise", () => {
    const html = renderToString(<HomePage />);
    expect(html).toMatch(/Crush your residency interview/);
    expect(html).toMatch(/Choose English or Traditional Chinese coaching/);
    expect(html).toMatch(/Discover your stories and strengths/);
    expect(html).toMatch(/Current pilot access is invitation-only/);
    expect(html).not.toMatch(/Create free account/i);
  });
  it("human feedback card is locked and disabled", () => {
    const html = renderToString(<LockedFeatureCard />);
    expect(html).toMatch(/Paid feature/);
    expect(html).not.toMatch(/MVP/);
    expect(html).toContain("disabled");
  });
  it("workspace placeholder uses neutral product copy, no milestones", () => {
    const html = renderToString(<WorkspacePlaceholder workspace={WORKSPACES[0]} />);
    expect(html).not.toMatch(/\bM[0-9]+\b|Coming in/);
    expect(html).toMatch(/Your practice sessions will appear here/);
    expect(html).toMatch(/1 session with per-question feedback only/);
    expect(html).toMatch(/upgrade to unlock/);
  });
  it("footer states no Match guarantee and makes no bilingual claim", () => {
    const html = renderToString(<SiteFooter />);
    expect(html).toMatch(/No Match guarantee/);
    expect(html).not.toMatch(/繁體中文/);
  });
});

describe("dashboard (mockup layout, honest pilot state)", () => {
  const html = renderToString(<Dashboard />);
  it("welcomes and offers the mock interview CTA", () => {
    expect(html).toMatch(/Welcome to MatchAtelier/);
    expect(html).toMatch(/Start Mock Interview/);
    expect(html).toContain('href="/practice"');
  });
  it("stat cards show honest state, no fabricated counts", () => {
    expect(html).toMatch(/Interview Practice/);
    expect(html).toMatch(/Audio Analysis/);
    expect(html).toMatch(/Story Bank/);
    expect(html.replace(/<!-- -->/g, "")).toMatch(/0 \/ 1/);
    expect(html).not.toMatch(/6 \/ 10|3 \/ 5/);
    expect(html).toMatch(/role="progressbar"/);
  });
  it("recent sessions table has honest empty state", () => {
    expect(html).toMatch(/Recent Sessions/);
    expect(html).toMatch(/No sessions yet/);
    expect(html).not.toMatch(/\bM[0-9]+\b|Coming in/);
  });
});

describe("feedback (mockup layout, honest empty state)", () => {
  const html = renderToString(<FeedbackPreview />);
  it("preserves mockup structure", () => {
    for (const text of [
      "Interview Feedback", "Overall Summary", "Key Strengths",
      "Question-by-Question", "Original Answer", "Coach Feedback",
      "Suggested Replacement", "Follow-up Questions",
      "Overall Performance", "Next Steps",
    ]) expect(html).toContain(text);
    expect(html).toMatch(/role="tablist"/);
  });
  it("shows no fabricated scores or sample feedback", () => {
    expect(html).toMatch(/Complete your pilot session to see feedback here/);
    expect(html).not.toMatch(/8\.1|Tell me about yourself/);
    expect(html).toContain("disabled");
    expect(html).not.toMatch(/\bM[0-9]+\b|Coming in/);
  });
});

describe("dashboard with real sessions (B05)", () => {
  it("shows real recent sessions and completed pilot count", () => {
    const html = renderToString(
      <Dashboard
        sessions={[
          {
            id: "s1", status: "in_progress", questionCount: 6,
            createdAt: "2026-12-17T12:00:00Z",
          },
        ]}
      />,
    );
    expect(html).toMatch(/Resume Mock Interview/);
    expect(html).toContain('href="/practice/s1"');
    expect(html).toMatch(/In progress/);
    expect(html).not.toMatch(/No sessions yet/);
    const done = renderToString(
      <Dashboard
        sessions={[
          {
            id: "s2", status: "submitted", questionCount: 6,
            createdAt: "2026-12-17T12:00:00Z",
          },
        ]}
      />,
    );
    expect(done.replace(/<!-- -->/g, "")).toMatch(/1 \/ 1/);
    expect(done).toMatch(/View Feedback/);
  });
});

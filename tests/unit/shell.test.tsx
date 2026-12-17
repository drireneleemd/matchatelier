import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import NavLinks, { isCurrent } from "@/components/NavLinks";
import LockedFeatureCard from "@/components/LockedFeatureCard";
import WorkspacePlaceholder from "@/components/WorkspacePlaceholder";
import SiteFooter from "@/components/SiteFooter";
import { FEEDBACK_LANGUAGES, NAV_ITEMS, WORKSPACES } from "@/lib/site";

describe("site shell config (B01)", () => {
  it("nav covers home and the three workspaces", () => {
    expect(NAV_ITEMS.map((i) => i.href)).toEqual(["/", "/practice", "/feedback", "/story", "/settings"]);
    expect(WORKSPACES.map((w) => w.label)).toEqual(["Practice", "Feedback", "Story"]);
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
    expect(isCurrent("/story", "/practice")).toBe(false);
  });
});

describe("shell components render accessibly", () => {
  it("nav sets aria-current on the active page only", () => {
    const html = renderToString(<NavLinks pathname="/feedback" />);
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html).toContain('href="/feedback"');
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
    expect(html).toMatch(/one full interview session/);
    expect(html).toMatch(/comprehensive summary feedback/);
  });
  it("footer states no Match guarantee and makes no bilingual claim", () => {
    const html = renderToString(<SiteFooter />);
    expect(html).toMatch(/No Match guarantee/);
    expect(html).not.toMatch(/繁體中文/);
  });
});

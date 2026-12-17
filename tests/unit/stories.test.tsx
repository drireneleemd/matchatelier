import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { validateStory } from "@/lib/stories";
import Dashboard from "@/components/Dashboard";
import { readFileSync } from "node:fs";
describe("pilot story validation", () => {
  it("rejects blank and oversized content", () => {
    expect(validateStory(" ", "body")).toBeTruthy();
    expect(validateStory("title", " ")).toBeTruthy();
    expect(validateStory("x".repeat(161), "body")).toBeTruthy();
    expect(validateStory("title", "x".repeat(12001))).toBeTruthy();
    expect(validateStory("title", "An honest experience.")).toBeNull();
  });
  it("shows the full dashboard with one saved story and included audio awaiting recording setup", () => {
    const html = renderToString(<Dashboard storyCount={1} storyAllowed />);
    expect(html).toContain("1 / 1");
    expect(html).toContain('href="/story"');
    expect(html).toContain("Included in your pilot: speech pace and filler-word feedback.");
    expect(html).toContain("Recording setup in progress");
    expect(html).not.toMatch(/delivery analysis.*locked/i);
    expect(html).toContain("Recent Sessions");
  });
  it("does not display a fake zero when Story data cannot load", () => {
    expect(renderToString(<Dashboard />)).toContain("Unavailable");
  });
  it("migration enforces RPC-only writes, transaction lock, owner and grant checks", () => {
    const sql = readFileSync("supabase/migrations/20261217000007_pilot_story.sql", "utf8");
    for (const fragment of ["pg_advisory_xact_lock", "uid uuid := auth.uid()",
      "p_base_revision", "owner_id = uid", "g.status in ('active', 'exhausted')",
      "drop policy stories_insert_own", "drop policy story_revisions_insert_own",
      "revoke all on function", "to authenticated", "set search_path = ''"])
      expect(sql).toContain(fragment);
  });
});

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
describe("recorded-session mounting (static regression)", () => {
 it("replaces text answer editing, not a text fallback", () => {
   const page = readFileSync("app/(app)/practice/[sessionId]/page.tsx", "utf8");
   expect(page).toContain("<RecordedSession");
   expect(page).not.toContain("<SessionAnswers");
 });
 it("locks question navigation for unsaved capture and proxies private replay", () => {
   const component = readFileSync("components/RecordedSession.tsx", "utf8");
   expect(component).toContain("disabled={locked");
   expect(component).toContain("/api/audio/");
   expect(component).not.toContain("getPublicUrl");
 });
 it("scopes privileged state reads to the authenticated owner", () => {
   const source = readFileSync("lib/audio/state.ts", "utf8");
   expect(source.match(/eq\("owner_id", userId\)/g)).toHaveLength(2);
 });
});

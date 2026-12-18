import { describe, it, expect } from "vitest";
import { coachingText, coachingZh } from "../../lib/i18n/coaching";
describe("coaching presentation copy", () => {
 it("preserves every English message and provides nonempty traditional Chinese copy", () => {
  for (const [en, zh] of Object.entries(coachingZh)) {
   expect(coachingText("en", en)).toBe(en);
   expect(coachingText("zh-Hant", en)).toBe(zh);
   expect(zh.trim().length).toBeGreaterThan(0);
  }
 });
 it("does not translate unknown performance content", () => {
  expect(coachingText("zh-Hant", "Tell me about yourself.")).toBe("Tell me about yourself.");
 });
});

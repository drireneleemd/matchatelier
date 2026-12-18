import { describe, it, expect } from "vitest";
import { en, zhHant, messages, normalizeLocale } from "@/lib/i18n/messages";
describe("coaching locale contract", () => {
  it("has exactly matching nonempty dictionary keys", () => {
    expect(Object.keys(zhHant).sort()).toEqual(Object.keys(en).sort());
    for (const value of Object.values(zhHant)) expect(value.trim().length).toBeGreaterThan(0);
  });
  it("defaults unsupported and absent preferences to English", () => {
    for (const value of [undefined, null, "", "zh", "zh-Hans", "fr"]) {
      expect(normalizeLocale(value)).toBe("en"); expect(messages(value)).toBe(en);
    }
    expect(messages("zh-Hant")).toBe(zhHant);
  });
});

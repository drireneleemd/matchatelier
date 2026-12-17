import { describe, expect, it } from "vitest";
import {
  HUMAN_FEEDBACK_LOCKED_IN_MVP,
  PILOT_FULL_SESSION_QUESTION_COUNT,
  PILOT_INCLUDES_ENTIRE_FEATURES,
  PILOT_INCLUDES_SUMMARY_FEEDBACK,
  PILOT_SESSION_LIMIT,
  UPGRADE_BLOCK_TEXT,
} from "@/lib/pilot";

describe("pilot configuration (CEO decisions 2026-12-17 12:20 + 14:43 ET)", () => {
  it("test user gets one full interview session", () => {
    expect(PILOT_SESSION_LIMIT).toBe(1);
  });
  it("pilot session includes entire features and summary feedback", () => {
    expect(PILOT_INCLUDES_ENTIRE_FEATURES).toBe(true);
    expect(PILOT_INCLUDES_SUMMARY_FEEDBACK).toBe(true);
  });
  it("full session is 8 questions", () => {
    expect(PILOT_FULL_SESSION_QUESTION_COUNT).toBe(8);
  });
  it("human feedback stays locked in MVP, including for pilot testers", () => {
    expect(HUMAN_FEEDBACK_LOCKED_IN_MVP).toBe(true);
  });
  it("upgrade block applies after the free full session", () => {
    expect(UPGRADE_BLOCK_TEXT).toMatch(/free full interview session/i);
    expect(UPGRADE_BLOCK_TEXT).toMatch(/upgrade/i);
  });
});

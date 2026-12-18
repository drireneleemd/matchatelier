import { describe, expect, it } from "vitest";
import { getAiConfig } from "@/lib/ai/config";
import * as pilot from "@/lib/pilot";
describe("A0 recorded pilot contract", () => {
  it("pins director-approved limits without a per-answer deadline", () => {
    expect(pilot.PILOT_FULL_SESSION_QUESTION_COUNT).toBe(6);
    expect(pilot.PILOT_MAX_RECORDED_SECONDS).toBe(1800);
    expect(pilot.PILOT_PER_ANSWER_LIMIT_SECONDS).toBeNull();
    expect(pilot.PILOT_RAW_AUDIO_RETENTION_DAYS).toBe(7);
    expect(pilot.PILOT_SESSION_COST_CEILING_USD).toBe(1);
    expect(pilot.PILOT_MONTHLY_COST_CEILING_USD).toBe(50);
    expect(pilot.PILOT_RECORDING_READY).toBe(false);
  });
  it("allows lower budgets but not higher than the approved monthly ceiling", () => {
    expect(getAiConfig({ AI_MONTHLY_CAP_USD: "20" }).monthlyCapUsd).toBe(20);
    expect(getAiConfig({ AI_MONTHLY_CAP_USD: "100" }).monthlyCapUsd).toBe(50);
  });
});

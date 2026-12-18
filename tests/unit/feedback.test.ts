import { describe, expect, it } from "vitest";
import { getAiConfig, aiUnavailableReason } from "@/lib/ai/config";
import { FakeAiProvider } from "@/lib/ai/fake";
import { createAiProvider } from "@/lib/ai/index";
import { OpenAiProvider } from "@/lib/ai/openai";
import {
  containsBannedClaim,
  parseAnswerFeedback,
  parseSessionSummary,
} from "@/lib/ai/schema";
import { AiValidationError } from "@/lib/ai/types";
import { InMemoryFeedbackRepository } from "@/lib/feedback/in-memory";
import { FeedbackService } from "@/lib/feedback/service";
import { EntitlementService } from "@/lib/entitlements/service";
import { InMemoryEntitlementRepository } from "@/lib/entitlements/in-memory";
import type { Grant } from "@/lib/entitlements/types";
import { InMemorySessionRepository } from "@/lib/sessions/in-memory";
import { PILOT_QUESTION_SLUGS } from "@/lib/sessions/questions";
import { SessionService } from "@/lib/sessions/service";
import type { QuestionVersion } from "@/lib/sessions/types";

const OWNER = "user-1";
const NOW = new Date("2026-12-17T12:00:00Z");

function questions(): QuestionVersion[] {
  return PILOT_QUESTION_SLUGS.map((slug, i) => ({
    id: `q-${i + 1}`,
    slug,
    version: 1,
    promptEn: `Question ${i + 1}?`,
    category: "general",
    isActive: true,
  }));
}

function grant(): Grant {
  return {
    id: "grant-1",
    ownerId: OWNER,
    planId: "pilot_free",
    source: "pilot",
    status: "active",
    sessionAllowance: 1,
    features: {
      entire_features: true,
      summary_feedback: true,
      human_feedback: false,
    },
    startsAt: new Date("2026-12-17T00:00:00Z"),
    expiresAt: null,
    createdAt: new Date("2026-12-17T00:00:00Z"),
  };
}

async function setup(
  options: {
    provider?: FakeAiProvider | null;
    config?: Partial<ReturnType<typeof getAiConfig>>;
    language?: "en" | "zh-Hant";
  } = {},
) {
  const sessionRepo = new InMemorySessionRepository(questions());
  const sessions = new SessionService(
    sessionRepo,
    new EntitlementService(new InMemoryEntitlementRepository([grant()])),
  );
  const { detail } = await sessions.createPilotSession(OWNER, "key-1", NOW);
  for (const answer of detail.answers) {
    await sessions.saveAnswer(
      OWNER,
      detail.session.id,
      answer.id,
      "I trained in Taiwan and cared for complex patients on my rotations, which taught me careful follow-up.",
      NOW,
    );
  }
  await sessions.completeSession(OWNER, detail.session.id, NOW);

  const feedbackRepo = new InMemoryFeedbackRepository();
  if (options.language) feedbackRepo.languages.set(OWNER, options.language);
  const config = {
    ...getAiConfig({ AI_PROVIDER: "fake" }),
    ...options.config,
  };
  const provider =
    options.provider === undefined ? new FakeAiProvider() : options.provider;
  const service = new FeedbackService(
    sessionRepo,
    feedbackRepo,
    provider,
    config,
    provider ? null : "AI feedback is not configured yet.",
  );
  return { service, sessionRepo, feedbackRepo, sessionId: detail.session.id };
}

describe("AI config / provider factory", () => {
  it("defaults to OpenAI gpt-5.4-mini, cap $50", () => {
    const config = getAiConfig({});
    expect(config.providerName).toBe("openai");
    expect(config.model).toBe("gpt-5.4-mini");
    expect(config.monthlyCapUsd).toBe(50);
    expect(aiUnavailableReason(config)).toMatch(/temporarily unavailable/);
    expect(createAiProvider(config).provider).toBeNull();
  });

  it("fake only when explicitly selected", () => {
    const { provider } = createAiProvider(
      getAiConfig({ AI_PROVIDER: "fake" }),
    );
    expect(provider?.name).toBe("fake");
  });

  it("openai provider when key present", () => {
    const { provider } = createAiProvider(
      getAiConfig({ OPENAI_API_KEY: "test-key" }),
    );
    expect(provider?.name).toBe("openai");
    expect(provider?.model).toBe("gpt-5.4-mini");
  });
});

describe("output schema + guardrails", () => {
  const valid = {
    whatWorked: "Direct answer.",
    whatToImprove: "Add an example.",
    suggestedReplacementEn: "One experience shaped my approach.",
    followUpQuestions: ["What was hardest?"],
    scores: {
      contentRelevance: 8,
      structureClarity: 7.5,
      useOfExamples: 6,
      selfAwarenessReflection: 7,
      communication: 8,
    },
  };

  it("parses valid feedback and summary", () => {
    expect(parseAnswerFeedback(valid).scores.contentRelevance).toBe(8);
    expect(
      parseSessionSummary({
        overallSummary: "Solid session.",
        keyStrengths: ["Clear"],
        nextSteps: ["Practice stories"],
        scores: valid.scores,
      }).keyStrengths,
    ).toEqual(["Clear"]);
  });

  it("rejects missing fields and out-of-range scores", () => {
    expect(() => parseAnswerFeedback({ ...valid, whatWorked: "" })).toThrow(
      AiValidationError,
    );
    expect(() =>
      parseAnswerFeedback({
        ...valid,
        scores: { ...valid.scores, communication: 11 },
      }),
    ).toThrow(AiValidationError);
  });

  it("rejects Match guarantee/probability claims (en + zh)", () => {
    expect(containsBannedClaim("This guarantees you will match.")).toBe(true);
    expect(containsBannedClaim("You have a 90% chance of matching.")).toBe(
      true,
    );
    expect(containsBannedClaim("保證錄取你想要的 program")).toBe(true);
    expect(containsBannedClaim("Strong, specific answer.")).toBe(false);
    expect(() =>
      parseAnswerFeedback({
        ...valid,
        whatToImprove: "Do this and you will match.",
      }),
    ).toThrow(AiValidationError);
  });
});

describe("OpenAI provider (mocked fetch, no real calls)", () => {
  it("sends structured-output request and parses usage", async () => {
    let seenBody: Record<string, unknown> = {};
    let seenAuth = "";
    const fetchFn = async (_url: unknown, init?: RequestInit) => {
      seenBody = JSON.parse(String(init?.body));
      seenAuth = String(
        (init?.headers as Record<string, string>).Authorization,
      );
      return new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  whatWorked: "Direct.",
                  whatToImprove: "Add example.",
                  suggestedReplacementEn: "One experience shaped me.",
                  followUpQuestions: ["Why?"],
                  scores: {
                    contentRelevance: 8,
                    structureClarity: 8,
                    useOfExamples: 8,
                    selfAwarenessReflection: 8,
                    communication: 8,
                  },
                }),
              },
            },
          ],
          usage: { prompt_tokens: 1000, completion_tokens: 500 },
        }),
        { status: 200 },
      );
    };
    const provider = new OpenAiProvider(
      "gpt-5.4-mini",
      "secret-key",
      fetchFn as typeof fetch,
    );
    const result = await provider.analyzeAnswer({
      questionEn: "Tell me about yourself.",
      answerBody: "I am a medical student.",
      language: "en",
      maxOutputTokens: 1400,
    });
    expect(seenAuth).toBe("Bearer secret-key");
    expect(seenBody.model).toBe("gpt-5.4-mini");
    expect(
      (seenBody.response_format as { type: string }).type,
    ).toBe("json_schema");
    expect(result.data.whatWorked).toBe("Direct.");
    expect(result.usage.inputTokens).toBe(1000);
    expect(result.usage.estimatedCostUsd).toBeGreaterThan(0);
  });

  it("maps HTTP errors without leaking content", async () => {
    const fetchFn = async () => new Response("nope", { status: 429 });
    const provider = new OpenAiProvider(
      "gpt-5.4-mini",
      "k",
      fetchFn as typeof fetch,
    );
    await expect(
      provider.analyzeAnswer({
        questionEn: "Q",
        answerBody: "A",
        language: "en",
        maxOutputTokens: 100,
      }),
    ).rejects.toMatchObject({ code: "ai_http_429", retryable: true });
  });
});

describe("feedback generation service", () => {
  it("generates per-answer + summary report, completes session", async () => {
    const { service, sessionRepo, feedbackRepo, sessionId } = await setup();
    const state = await service.generateFeedback(OWNER, sessionId, NOW);
    expect(state.kind).toBe("ready");
    if (state.kind !== "ready") return;
    expect(state.report.answers).toHaveLength(6);
    expect(state.report.summary?.keyStrengths.length).toBeGreaterThan(0);
    expect(state.report.answers[0].feedback.scores.communication)
      .toBeGreaterThan(0);
    const session = await sessionRepo.getSession(OWNER, sessionId);
    expect(session?.status).toBe("completed");
    expect(feedbackRepo.jobs[0].status).toBe("succeeded");
    expect(feedbackRepo.usageEntries).toHaveLength(7);
  });

  it("is idempotent: regenerating returns same report, no new calls", async () => {
    const provider = new FakeAiProvider();
    const { service, feedbackRepo, sessionId } = await setup({ provider });
    const first = await service.generateFeedback(OWNER, sessionId, NOW);
    const callsAfterFirst = provider.calls;
    const second = await service.generateFeedback(OWNER, sessionId, NOW);
    expect(provider.calls).toBe(callsAfterFirst);
    expect(feedbackRepo.reports).toHaveLength(1);
    expect(feedbackRepo.jobs).toHaveLength(1);
    if (first.kind === "ready" && second.kind === "ready") {
      expect(second.report.id).toBe(first.report.id);
    } else {
      throw new Error("expected ready states");
    }
  });

  it("uses Settings feedback language (zh-Hant explanations)", async () => {
    const { service, sessionId } = await setup({ language: "zh-Hant" });
    const state = await service.generateFeedback(OWNER, sessionId, NOW);
    if (state.kind !== "ready") throw new Error("expected ready");
    expect(state.report.language).toBe("zh-Hant");
    expect(state.report.answers[0].feedback.whatWorked).toMatch(/[\u4e00-\u9fff]/);
    expect(state.report.answers[0].feedback.suggestedReplacementEn)
      .not.toMatch(/[\u4e00-\u9fff]/);
  });

  it("not configured: honest state, no job, session untouched", async () => {
    const { service, sessionRepo, feedbackRepo, sessionId } = await setup({
      provider: null,
    });
    const state = await service.generateFeedback(OWNER, sessionId, NOW);
    expect(state.kind).toBe("not_configured");
    expect(feedbackRepo.jobs).toHaveLength(0);
    expect((await sessionRepo.getSession(OWNER, sessionId))?.status)
      .toBe("submitted");
  });

  it("monthly cap: blocks generation with honest paused state", async () => {
    const { service, feedbackRepo, sessionId } = await setup({
      config: { monthlyCapUsd: 0.0001, model: "gpt-5.4-mini" },
    });
    const state = await service.generateFeedback(OWNER, sessionId, NOW);
    expect(state.kind).toBe("cap_exceeded");
    expect(feedbackRepo.reports).toHaveLength(0);
    const again = await service.getFeedbackState(OWNER, sessionId);
    expect(again.kind).toBe("cap_exceeded");
  });

  it("failure marks job/session failed; retry succeeds, one report", async () => {
    const provider = new FakeAiProvider({ failFirstCalls: 1 });
    const { service, sessionRepo, feedbackRepo, sessionId } = await setup({
      provider,
    });
    const failed = await service.generateFeedback(OWNER, sessionId, NOW);
    expect(failed.kind).toBe("failed");
    expect((await sessionRepo.getSession(OWNER, sessionId))?.status)
      .toBe("failed");
    const retried = await service.generateFeedback(OWNER, sessionId, NOW);
    expect(retried.kind).toBe("ready");
    expect(feedbackRepo.reports).toHaveLength(1);
    expect(feedbackRepo.attempts).toHaveLength(2);
    expect(feedbackRepo.jobs).toHaveLength(1);
  });

  it("guardrail-violating output fails after one validation retry", async () => {
    const provider = new FakeAiProvider({ bannedClaim: true });
    const { service, feedbackRepo, sessionId } = await setup({ provider });
    const state = await service.generateFeedback(OWNER, sessionId, NOW);
    expect(state.kind).toBe("failed");
    expect(feedbackRepo.reports).toHaveLength(0);
    expect(provider.calls).toBe(2); // initial + one validation retry
  });

  it("cross-owner access is rejected", async () => {
    const { service, sessionId } = await setup();
    await expect(
      service.generateFeedback("other-user", sessionId, NOW),
    ).rejects.toThrow(/not found/);
    await expect(
      service.getFeedbackState("other-user", sessionId),
    ).rejects.toThrow(/not found/);
  });
});

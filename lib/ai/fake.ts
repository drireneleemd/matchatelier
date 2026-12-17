import { parseAnswerFeedback, parseSessionSummary } from "./schema";
import type {
  AiProvider,
  AiResult,
  AnalyzeAnswerInput,
  AnswerFeedback,
  SessionSummary,
  SummarizeSessionInput,
} from "./types";

/**
 * Deterministic fake provider for tests and local dev (B07).
 * Only active when AI_PROVIDER=fake is set explicitly; never a
 * silent fallback in production. Output still passes the same
 * schema/guardrail validation as real providers.
 */
export class FakeAiProvider implements AiProvider {
  readonly name = "fake";
  readonly model = "fake";
  calls = 0;

  constructor(
    private readonly behavior: {
      /** Throw on the first N calls (retry testing). */
      failFirstCalls?: number;
      /** Return guardrail-violating output (validation testing). */
      bannedClaim?: boolean;
    } = {},
  ) {}

  private maybeFail() {
    this.calls += 1;
    if (this.calls <= (this.behavior.failFirstCalls ?? 0)) {
      throw new Error("fake provider failure");
    }
  }

  private usage(input: string, output: string) {
    return {
      inputTokens: Math.ceil(input.length / 4),
      outputTokens: Math.ceil(output.length / 4),
      estimatedCostUsd: 0,
    };
  }

  async analyzeAnswer(
    input: AnalyzeAnswerInput,
  ): Promise<AiResult<AnswerFeedback>> {
    this.maybeFail();
    const words = input.answerBody.trim().split(/\s+/).filter(Boolean).length;
    const base = Math.max(3, Math.min(9, Math.round(words / 25) + 3));
    const zh = input.language === "zh-Hant";
    const raw = {
      whatWorked: zh
        ? "你直接回應了問題，並給出具體的背景說明。"
        : "You answered the question directly and gave concrete context.",
      whatToImprove: this.behavior.bannedClaim
        ? "This guarantees you will match at your top program."
        : zh
          ? "加入一個具體例子，並說明你從中學到什麼，會更有說服力。"
          : "Add one concrete example and what you learned from it to make the answer more convincing.",
      suggestedReplacementEn:
        "One experience that shaped how I think about this was described in my answer, and it taught me to focus on the patient in front of me.",
      followUpQuestions: [
        "What was the most challenging part of that experience?",
        "How did it change how you work with a team?",
      ],
      scores: {
        contentRelevance: base,
        structureClarity: Math.max(0, base - 0.5),
        useOfExamples: Math.max(0, base - 1),
        selfAwarenessReflection: base,
        communication: Math.min(10, base + 0.5),
      },
    };
    return {
      data: parseAnswerFeedback(raw),
      usage: this.usage(input.answerBody, JSON.stringify(raw)),
    };
  }

  async summarizeSession(
    input: SummarizeSessionInput,
  ): Promise<AiResult<SessionSummary>> {
    this.maybeFail();
    const zh = input.language === "zh-Hant";
    const avg = (key: keyof AnswerFeedback["scores"]) =>
      Math.round(
        (input.items.reduce((sum, i) => sum + i.feedback.scores[key], 0) /
          Math.max(1, input.items.length)) *
          10,
      ) / 10;
    const raw = {
      overallSummary: zh
        ? "整體而言，你的回答清楚且有條理；下一步是讓每個回答都有具體例子支撐。"
        : "Overall your answers were clear and organized; the next step is supporting each answer with a concrete example.",
      keyStrengths: zh
        ? ["回答切題", "結構清楚"]
        : ["Direct, on-topic answers", "Clear structure"],
      nextSteps: zh
        ? ["每個回答準備一個具體故事", "練習用一句話總結重點"]
        : [
            "Prepare one concrete story per answer",
            "Practice ending with a one-sentence takeaway",
          ],
      scores: {
        contentRelevance: avg("contentRelevance"),
        structureClarity: avg("structureClarity"),
        useOfExamples: avg("useOfExamples"),
        selfAwarenessReflection: avg("selfAwarenessReflection"),
        communication: avg("communication"),
      },
    };
    return {
      data: parseSessionSummary(raw),
      usage: this.usage(
        input.items.map((i) => i.answerBody).join(" "),
        JSON.stringify(raw),
      ),
    };
  }
}

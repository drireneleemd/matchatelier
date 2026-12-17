import {
  AiValidationError,
  type AnswerFeedback,
  type ScoreSet,
  type SessionSummary,
} from "./types";

/**
 * Structured-output schemas + hand-rolled validation (B07/B08).
 * The JSON schemas are sent to providers that support structured
 * output; every response is still validated here before it can be
 * stored or shown, including guardrails: no Match guarantee or
 * probability language ever reaches the user.
 */

const scoreSchema = { type: "number", minimum: 0, maximum: 10 } as const;

export const SCORE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "contentRelevance",
    "structureClarity",
    "useOfExamples",
    "selfAwarenessReflection",
    "communication",
  ],
  properties: {
    contentRelevance: scoreSchema,
    structureClarity: scoreSchema,
    useOfExamples: scoreSchema,
    selfAwarenessReflection: scoreSchema,
    communication: scoreSchema,
  },
} as const;

export const ANSWER_FEEDBACK_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: [
    "whatWorked",
    "whatToImprove",
    "suggestedReplacementEn",
    "followUpQuestions",
    "scores",
  ],
  properties: {
    whatWorked: { type: "string" },
    whatToImprove: { type: "string" },
    suggestedReplacementEn: { type: "string" },
    followUpQuestions: {
      type: "array",
      items: { type: "string" },
      maxItems: 4,
    },
    scores: SCORE_JSON_SCHEMA,
  },
} as const;

export const SESSION_SUMMARY_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["overallSummary", "keyStrengths", "nextSteps", "scores"],
  properties: {
    overallSummary: { type: "string" },
    keyStrengths: { type: "array", items: { type: "string" }, maxItems: 6 },
    nextSteps: { type: "array", items: { type: "string" }, maxItems: 6 },
    scores: SCORE_JSON_SCHEMA,
  },
} as const;

/**
 * Guardrail patterns: outcome guarantees / probabilities about the
 * Match are forbidden product-wide (PRD). Checked on every string
 * the model returns, in English and Traditional Chinese.
 */
const BANNED_PATTERNS: RegExp[] = [
  /guarantee[ds]?\b[^.]{0,60}\b(match|residency|position|spot)/i,
  /\b(will|you'?ll|certain to|sure to)\s+(definitely\s+)?match\b/i,
  /\b(match|matching)\s+(probability|chance|odds|likelihood)/i,
  /\b\d{1,3}\s?%\s*(chance|probability|likelihood|odds)/i,
  /保證(錄取|上榜|配對|match)/,
  /(錄取|配對)(機率|概率|勝率)/,
];

export function containsBannedClaim(text: string): boolean {
  return BANNED_PATTERNS.some((p) => p.test(text));
}

function fail(msg: string): never {
  throw new AiValidationError(msg);
}

function asObject(v: unknown, what: string): Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    fail(`${what} is not an object`);
  }
  return v as Record<string, unknown>;
}

function asText(v: unknown, field: string, max = 4000): string {
  if (typeof v !== "string" || !v.trim()) fail(`${field} missing`);
  const text = v.trim();
  if (text.length > max) fail(`${field} too long`);
  if (containsBannedClaim(text)) {
    fail(`${field} contains a forbidden outcome claim`);
  }
  return text;
}

function asTextList(v: unknown, field: string, maxItems: number): string[] {
  if (!Array.isArray(v) || v.length === 0) fail(`${field} missing`);
  if (v.length > maxItems) fail(`${field} has too many items`);
  return v.map((item, i) => asText(item, `${field}[${i}]`, 600));
}

function asScore(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) fail(`${field} missing`);
  if (v < 0 || v > 10) fail(`${field} out of range 0-10`);
  return Math.round(v * 10) / 10;
}

function parseScores(v: unknown): ScoreSet {
  const o = asObject(v, "scores");
  return {
    contentRelevance: asScore(o.contentRelevance, "scores.contentRelevance"),
    structureClarity: asScore(o.structureClarity, "scores.structureClarity"),
    useOfExamples: asScore(o.useOfExamples, "scores.useOfExamples"),
    selfAwarenessReflection: asScore(
      o.selfAwarenessReflection,
      "scores.selfAwarenessReflection",
    ),
    communication: asScore(o.communication, "scores.communication"),
  };
}

export function parseAnswerFeedback(v: unknown): AnswerFeedback {
  const o = asObject(v, "answer feedback");
  return {
    whatWorked: asText(o.whatWorked, "whatWorked"),
    whatToImprove: asText(o.whatToImprove, "whatToImprove"),
    suggestedReplacementEn: asText(
      o.suggestedReplacementEn,
      "suggestedReplacementEn",
      2000,
    ),
    followUpQuestions: asTextList(o.followUpQuestions, "followUpQuestions", 4),
    scores: parseScores(o.scores),
  };
}

export function parseSessionSummary(v: unknown): SessionSummary {
  const o = asObject(v, "session summary");
  return {
    overallSummary: asText(o.overallSummary, "overallSummary", 6000),
    keyStrengths: asTextList(o.keyStrengths, "keyStrengths", 6),
    nextSteps: asTextList(o.nextSteps, "nextSteps", 6),
    scores: parseScores(o.scores),
  };
}

export function overallScore(scores: ScoreSet): number {
  const values = Object.values(scores);
  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.round(avg * 10) / 10;
}

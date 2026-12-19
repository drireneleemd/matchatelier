/**
 * Vendor-neutral AI provider contract (B07).
 *
 * Server-only: never import lib/ai from client components. No vendor
 * types leak through this interface — swapping providers (CEO
 * decision 2026-12-17: OpenAI first, vendor-neutral) means writing
 * one new implementation of AiProvider and setting AI_PROVIDER.
 */

export type FeedbackLanguage = "en" | "zh-Hant";

/** Score categories from the CEO-approved feedback mockup (0–10). */
export interface ScoreSet {
  contentRelevance: number;
  structureClarity: number;
  useOfExamples: number;
  selfAwarenessReflection: number;
  communication: number;
}

export const SCORE_CATEGORIES: { key: keyof ScoreSet; label: string }[] = [
  { key: "contentRelevance", label: "Content & Relevance" },
  { key: "structureClarity", label: "Structure & Clarity" },
  { key: "useOfExamples", label: "Use of Examples" },
  { key: "selfAwarenessReflection", label: "Self-Awareness & Reflection" },
  { key: "communication", label: "Communication" },
];

export interface AnswerFeedback {
  /** What worked well (feedback language). */
  whatWorked: string;
  /** What to improve and how to adjust (feedback language). */
  whatToImprove: string;
  /** Suggested replacement sentence(s), always English. Must only
   * restate facts the user actually gave. */
  suggestedReplacementEn: string;
  /** Likely follow-up questions (English). */
  followUpQuestions: string[];
  scores: ScoreSet;
}

export interface SessionSummary {
  /** Overall summary (feedback language). */
  overallSummary: string;
  keyStrengths: string[];
  nextSteps: string[];
  scores: ScoreSet;
}

export interface TokenUsage {
  /** Present only for explicit provider-reported token usage, never estimates. */
  receipt?: { requestId: string; model: string; inputTokens: number; outputTokens: number };
  inputTokens: number;
  outputTokens: number;
  /** Estimated USD cost of this call (provider price table). */
  estimatedCostUsd: number;
}

export interface AiResult<T> {
  data: T;
  usage: TokenUsage;
}

export interface AnalyzeAnswerInput {
  questionEn: string;
  answerBody: string;
  language: FeedbackLanguage;
  maxOutputTokens: number;
  applicantContext?: Record<string, unknown>;
}

export interface SummarizeSessionInput {
  items: {
    questionEn: string;
    answerBody: string;
    feedback: AnswerFeedback;
  }[];
  language: FeedbackLanguage;
  maxOutputTokens: number;
  applicantContext?: Record<string, unknown>;
}

export interface AiProvider {
  /** Stable provider id stored on jobs/reports, e.g. "openai". */
  readonly name: string;
  readonly model: string;
  analyzeAnswer(input: AnalyzeAnswerInput): Promise<AiResult<AnswerFeedback>>;
  summarizeSession(
    input: SummarizeSessionInput,
  ): Promise<AiResult<SessionSummary>>;
}

export class AiNotConfiguredError extends Error {
  readonly code = "ai_not_configured";
  constructor(message = "AI feedback is not configured yet.") {
    super(message);
    this.name = "AiNotConfiguredError";
  }
}

export class AiProviderError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly retryable: boolean = true,
  ) {
    super(message);
    this.name = "AiProviderError";
  }
}

export class AiValidationError extends Error {
  readonly code = "ai_output_invalid";
  constructor(message: string) {
    super(message);
    this.name = "AiValidationError";
  }
}

export const PROMPT_VERSION = "feedback-v2-profile-context";
export const RUBRIC_VERSION = "rubric-v1";
export const SCHEMA_VERSION = "feedback-schema-v1";

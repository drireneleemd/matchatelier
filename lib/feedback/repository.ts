import type { FeedbackLanguage, TokenUsage } from "@/lib/ai/types";
import type { FeedbackJob, FeedbackReport, JobStatus } from "./types";

/**
 * Persistence boundary for feedback jobs/reports (B07/B08).
 * jobs/reports/answer_feedback/audit_events are server-managed
 * (RLS select-own only), so the Supabase implementation uses the
 * service-role client and MUST scope every query by ownerId from
 * the verified auth session.
 */
export interface FeedbackRepository {
  getFeedbackLanguage(ownerId: string): Promise<FeedbackLanguage>;
  findJobByKey(
    ownerId: string,
    idempotencyKey: string,
  ): Promise<FeedbackJob | null>;
  createJob(input: {
    ownerId: string;
    sessionId: string;
    idempotencyKey: string;
    provider: string;
    model: string;
    promptVersion: string;
    rubricVersion: string;
    schemaVersion: string;
    now: Date;
  }): Promise<FeedbackJob>;
  updateJob(
    ownerId: string,
    jobId: string,
    patch: { status: JobStatus; errorCode?: string | null; now: Date },
  ): Promise<FeedbackJob>;
  /** Next attempt number for a job (1-based). */
  countAttempts(ownerId: string, jobId: string): Promise<number>;
  startAttempt(input: {
    ownerId: string;
    jobId: string;
    attemptNo: number;
    now: Date;
  }): Promise<void>;
  finishAttempt(input: {
    ownerId: string;
    jobId: string;
    attemptNo: number;
    status: "succeeded" | "failed";
    latencyMs: number;
    usage: Record<string, unknown>;
    errorCode?: string | null;
    now: Date;
  }): Promise<void>;
  findReportBySession(
    ownerId: string,
    sessionId: string,
  ): Promise<FeedbackReport | null>;
  /**
   * Insert report + per-answer feedback. If a report already exists
   * for the session, return it unchanged (idempotent regeneration).
   */
  createReport(input: {
    ownerId: string;
    sessionId: string;
    report: Omit<FeedbackReport, "id" | "ownerId" | "sessionId" | "createdAt">;
    now: Date;
  }): Promise<FeedbackReport>;
  /**
   * Record one AI call's token usage/cost in audit_events
   * (event_type 'ai_usage'). Never includes answer content.
   */
  recordAiUsage(input: {
    ownerId: string;
    sessionId: string;
    provider: string;
    model: string;
    callKind: "analyze_answer" | "summarize_session";
    usage: TokenUsage;
    now: Date;
  }): Promise<void>;
  /** Total estimated AI cost (USD) since the given instant, all users. */
  sumAiCostUsdSince(since: Date): Promise<number>;
}

export class DuplicateJobKeyError extends Error {
  readonly code = "duplicate_job_key";
  constructor(key: string) {
    super(`Job idempotency key ${key} already exists for this owner`);
    this.name = "DuplicateJobKeyError";
  }
}

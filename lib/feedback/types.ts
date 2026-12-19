import type {
  AnswerFeedback,
  FeedbackLanguage,
  SessionSummary,
} from "@/lib/ai/types";

/**
 * Feedback generation domain types (B07/B08). Server-only.
 * Mirrors B02 tables: jobs, job_attempts, reports, answer_feedback,
 * audit_events (AI usage/cost ledger entries).
 */

export type JobStatus =
  | "queued"
  | "running"
  | "succeeded"
  | "failed"
  | "cancelled";

export interface FeedbackJob {
  id: string;
  ownerId: string;
  sessionId: string;
  status: JobStatus;
  idempotencyKey: string;
  provider: string | null;
  model: string | null;
  errorCode: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StoredAnswerFeedback {
  delivery?: ReturnType<typeof import("@/lib/transcription/metrics").transcriptMetrics>;
  transcriptRevision?: number;
  answerId: string;
  position: number;
  questionEn: string;
  answerBody: string;
  feedback: AnswerFeedback;
}

export interface FeedbackReport {
  comprehensiveLocked?: boolean;
  id: string;
  ownerId: string;
  sessionId: string;
  version: number;
  summary: SessionSummary | null;
  language: FeedbackLanguage;
  provider: string | null;
  model: string | null;
  createdAt: Date;
  answers: StoredAnswerFeedback[];
}

/** What the UI shows for a session's feedback. */
export type FeedbackState =
  | { kind: "ready"; report: FeedbackReport }
  | { kind: "processing" }
  | { kind: "failed"; message: string }
  | { kind: "not_configured"; message: string }
  | { kind: "cap_exceeded"; message: string }
  | { kind: "not_started" };

export const CAP_EXCEEDED_MESSAGE =
  "Feedback generation is paused for this month because the AI budget limit was reached. Your answers are saved; please try again next month.";
export const NOT_CONFIGURED_MESSAGE =
  "Your answers are saved. Feedback will be available soon.";
export const FAILED_MESSAGE =
  "We could not prepare your feedback. Your answers are saved — please retry.";

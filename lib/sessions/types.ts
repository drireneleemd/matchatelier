/**
 * B05 session domain types. Mirror the B02 schema (sessions, answers,
 * answer_revisions, question_versions) plus migration 20261217000005
 * ('abandoned' status, sessions.idempotency_key).
 *
 * Server-only: never import lib/sessions from client components.
 */

export type SessionStatus =
  | "draft"
  | "in_progress"
  | "submitted"
  | "analyzing"
  | "completed"
  | "failed"
  | "abandoned";

export interface QuestionVersion {
  id: string;
  slug: string;
  version: number;
  promptEn: string;
  category: string;
  isActive: boolean;
}

export interface Session {
  id: string;
  ownerId: string;
  status: SessionStatus;
  questionCount: number | null;
  idempotencyKey: string | null;
  startedAt: Date | null;
  submittedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SessionAnswer {
  id: string;
  ownerId: string;
  sessionId: string;
  questionVersionId: string;
  questionPromptEn?: string;
  questionCategory?: string;
  position: number;
  /** Latest revision body, or "" when unanswered. */
  body: string;
  revisionCount: number;
}

export interface SessionDetail {
  session: Session;
  answers: SessionAnswer[];
  /** Question snapshot in position order, keyed by answer position. */
  questions: QuestionVersion[];
  answeredCount: number;
}

/** Pilot-facing state shown on the Mock Interview page. */
export type PilotState =
  | { kind: "available"; remaining: number }
  | { kind: "in_progress"; session: Session; answeredCount: number }
  | { kind: "used"; session: Session | null }
  | { kind: "no_grant" };

export class SessionNotFoundError extends Error {
  readonly code = "session_not_found";
  constructor(id: string) {
    super(`Session ${id} not found for this owner`);
    this.name = "SessionNotFoundError";
  }
}

export class InvalidSessionTransitionError extends Error {
  readonly code = "invalid_session_transition";
  constructor(id: string, from: string, to: string) {
    super(`Session ${id} cannot move from ${from} to ${to}`);
    this.name = "InvalidSessionTransitionError";
  }
}

export class QuestionSeedError extends Error {
  readonly code = "question_seed_incomplete";
  constructor(message: string) {
    super(message);
    this.name = "QuestionSeedError";
  }
}

/**
 * A save based on a stale revision (another tab saved first). The
 * newer server version is carried so the UI can offer a choice
 * instead of silently clobbering it (B06).
 */
export class AnswerConflictError extends Error {
  readonly code = "answer_conflict";
  constructor(
    readonly answerId: string,
    readonly latestBody: string,
    readonly revisionCount: number,
  ) {
    super(
      "This answer was updated in another tab. Review the newer version before saving.",
    );
    this.name = "AnswerConflictError";
  }
}

export class IncompleteSessionError extends Error {
  readonly code = "session_incomplete";
  constructor(answered: number, total: number) {
    super(
      `Answer all ${total} questions before finishing (${answered}/${total} answered).`,
    );
    this.name = "IncompleteSessionError";
  }
}

import type {
  QuestionVersion,
  Session,
  SessionAnswer,
  SessionStatus,
} from "./types";

/**
 * Persistence boundary for sessions (B05).
 *
 * Implementations:
 * - Supabase (lib/sessions/supabase.ts): user client under RLS for
 *   sessions/answers/revisions/question reads, so a user can only
 *   ever touch their own rows; entitlement reserve/settle/release go
 *   through the service-role RPC repository instead.
 * - In-memory (lib/sessions/in-memory.ts): tests.
 *
 * Every method takes ownerId from the verified server session and
 * must scope to it; ids from the client are never trusted alone.
 */
export interface SessionRepository {
  readonly atomicCreditLifecycle?: boolean;
  startV3Session?(key: string): Promise<Session>;
  v3Access?(): Promise<{available:boolean;paid:boolean}>;
  startBankSession?(key: string, count: number): Promise<Session>;
  /** Active question_versions rows for the given slugs. */
  listActiveQuestions(slugs: readonly string[]): Promise<QuestionVersion[]>;
  getSession(ownerId: string, sessionId: string): Promise<Session | null>;
  findSessionByIdempotencyKey(
    ownerId: string,
    idempotencyKey: string,
  ): Promise<Session | null>;
  /** Most recent draft/in_progress session, if any. */
  findActiveSession(ownerId: string): Promise<Session | null>;
  listSessions(ownerId: string, limit: number): Promise<Session[]>;
  /**
   * Insert the session plus one answers row per snapshotted question
   * (position 1..n). Throws DuplicateSessionKeyError when the
   * (owner, idempotency_key) unique index rejects a racing insert.
   */
  createSession(input: {
    ownerId: string;
    idempotencyKey: string;
    questionVersionIds: string[];
    now: Date;
  }): Promise<Session>;
  deleteSession(ownerId: string, sessionId: string): Promise<void>;
  updateSessionStatus(
    ownerId: string,
    sessionId: string,
    status: SessionStatus,
    now: Date,
  ): Promise<Session>;
  listAnswers(ownerId: string, sessionId: string): Promise<SessionAnswer[]>;
  listQuestionsByIds(ids: string[]): Promise<QuestionVersion[]>;
  /**
   * Append a revision; returns the answer with its latest body.
   * When `expectedRevisionCount` is given and the current revision
   * count differs (another tab saved), throws AnswerConflictError
   * unless the body already matches the latest revision (idempotent
   * retry after a lost response). Saving an unchanged body is a
   * no-op: no duplicate revision row.
   */
  saveAnswerRevision(input: {
    ownerId: string;
    sessionId: string;
    answerId: string;
    body: string;
    now: Date;
    expectedRevisionCount?: number;
  }): Promise<SessionAnswer>;
}

export class DuplicateSessionKeyError extends Error {
  readonly code = "duplicate_session_key";
  constructor(key: string) {
    super(`Session idempotency key ${key} already exists for this owner`);
    this.name = "DuplicateSessionKeyError";
  }
}

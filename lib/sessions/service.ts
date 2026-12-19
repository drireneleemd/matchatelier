import { parseQuestionCount } from "./length";
import type { EntitlementService } from "@/lib/entitlements/service";
import { PILOT_QUESTION_SLUGS, resolvePilotQuestions } from "./questions";
import {
  DuplicateSessionKeyError,
  type SessionRepository,
} from "./repository";
import { canTransition, isActiveSession, isConsumedSession } from "./state";
import {
  IncompleteSessionError,
  InvalidSessionTransitionError,
  SessionNotFoundError,
  type PilotState,
  type Session,
  type SessionAnswer,
  type SessionDetail,
} from "./types";

export const MAX_ANSWER_LENGTH = 20_000;

/**
 * Session lifecycle service (B05). Server-only; ownerId always comes
 * from the verified auth session.
 *
 * Entitlement interaction (B04): creating a session reserves one
 * full-session allowance; finishing (submit) settles it; abandoning
 * releases it so the pilot session is restored. A second create
 * while a session is active returns that session (resume) instead of
 * consuming again, and create is idempotent per idempotency key
 * (double-click safe).
 */
export class SessionService {
  constructor(
    private readonly repo: SessionRepository,
    private readonly entitlements: EntitlementService,
  ) {}

  async getPilotState(ownerId: string): Promise<PilotState> {
    const active = await this.repo.findActiveSession(ownerId);
    if (active) {
      const answers = await this.repo.listAnswers(ownerId, active.id);
      return {
        kind: "in_progress",
        session: active,
        answeredCount: answers.filter((a) => a.body.trim()).length,
      };
    }
    if(this.repo.v3Access) {
      const access=await this.repo.v3Access();
      if(access.available) return {kind:"available",remaining:1};
      const effective=await this.entitlements.getEffective(ownerId);
      if(effective.totalAllowance===0 && !access.paid) return {kind:"no_grant"};
      const recent=await this.repo.listSessions(ownerId,1);
      return {kind:"used",session:recent[0]??null};
    }
    const effective = await this.entitlements.getEffective(ownerId);
    if (effective.remaining > 0) {
      return { kind: "available", remaining: effective.remaining };
    }
    if (effective.totalAllowance === 0) return { kind: "no_grant" };
    const recent = await this.repo.listSessions(ownerId, 10);
    return {
      kind: "used",
      session: recent.find((s) => isConsumedSession(s.status)) ?? null,
    };
  }

  async createPilotSession(
    ownerId: string,
    idempotencyKey: string,
    now: Date = new Date(),
    questionCount = 6,
  ): Promise<{ detail: SessionDetail; created: boolean }> {
    if(this.repo.startV3Session) {
      const session=await this.repo.startV3Session(idempotencyKey.trim());
      return {detail:await this.getSessionDetail(ownerId,session.id),created:true};
    }
    parseQuestionCount(questionCount);
    const key = idempotencyKey.trim();
    if (!key) throw new Error("An idempotency key is required.");

    const existing = await this.repo.findSessionByIdempotencyKey(ownerId, key);
    if (existing && existing.status !== "abandoned") {
      if (existing.questionCount !== questionCount) throw new Error("Session length changed. Resume the existing session.");
      return { detail: await this.getSessionDetail(ownerId, existing.id), created: false };
    }
    const active = await this.repo.findActiveSession(ownerId);
    if (active) {
      return { detail: await this.getSessionDetail(ownerId, active.id), created: false };
    }

    if (this.repo.startBankSession) {
      const session = await this.repo.startBankSession(existing ? `${key}:after-abandon:${existing.id}` : key, questionCount);
      return { detail: await this.getSessionDetail(ownerId, session.id), created: true };
    }

    // Resolve the question snapshot before consuming any allowance:
    // a missing seed must fail without touching the pilot grant.
    const questions = resolvePilotQuestions(
      await this.repo.listActiveQuestions(PILOT_QUESTION_SLUGS),
    );

    let session: Session;
    try {
      session = await this.repo.createSession({
        ownerId,
        // An abandoned session keeps its key; a retry after abandon
        // with a stale form key gets a derived key, never a trap.
        idempotencyKey: existing ? `${key}:after-abandon:${existing.id}` : key,
        questionVersionIds: questions.slice(0, questionCount).map((q) => q.id),
        now,
      });
    } catch (err) {
      if (err instanceof DuplicateSessionKeyError) {
        const raced = await this.repo.findSessionByIdempotencyKey(ownerId, key);
        if (raced) {
          return {
            detail: await this.getSessionDetail(ownerId, raced.id),
            created: false,
          };
        }
      }
      throw err;
    }

    if (this.repo.atomicCreditLifecycle) return { detail: await this.getSessionDetail(ownerId, session.id), created: true };
    try {
      await this.entitlements.reserveFullSession(
        ownerId,
        `full-session:${session.id}`,
        { sessionId: session.id, now },
      );
    } catch (err) {
      // No allowance (or reserve failure): remove the just-created
      // session so no orphan consumes the resume slot.
      await this.repo.deleteSession(ownerId, session.id).catch(() => {});
      throw err;
    }

    return { detail: await this.getSessionDetail(ownerId, session.id), created: true };
  }

  async getSessionDetail(
    ownerId: string,
    sessionId: string,
  ): Promise<SessionDetail> {
    const session = await this.repo.getSession(ownerId, sessionId);
    if (!session) throw new SessionNotFoundError(sessionId);
    const answers = await this.repo.listAnswers(ownerId, sessionId);
    const byId = new Map(
      (await this.repo.listQuestionsByIds(answers.map((a) => a.questionVersionId)))
        .map((q) => [q.id, q]),
    );
    return {
      session,
      answers,
      questions: answers.map((a) => {
        const q = byId.get(a.questionVersionId);
        if (!q) throw new Error(`Question ${a.questionVersionId} missing`);
        return { ...q, promptEn: a.questionPromptEn ?? q.promptEn, category: a.questionCategory ?? q.category };
      }),
      answeredCount: answers.filter((a) => a.body.trim()).length,
    };
  }

  async listRecentSessions(ownerId: string, limit = 5): Promise<Session[]> {
    return this.repo.listSessions(ownerId, limit);
  }

  async saveAnswer(
    ownerId: string,
    sessionId: string,
    answerId: string,
    body: string,
    now: Date = new Date(),
    expectedRevisionCount?: number,
  ): Promise<SessionAnswer> {
    const session = await this.requireSession(ownerId, sessionId);
    if (!isActiveSession(session.status)) {
      throw new InvalidSessionTransitionError(
        sessionId, session.status, "in_progress",
      );
    }
    if (body.length > MAX_ANSWER_LENGTH) {
      throw new Error(
        `Answers are limited to ${MAX_ANSWER_LENGTH.toLocaleString()} characters.`,
      );
    }
    return this.repo.saveAnswerRevision({
      ownerId, sessionId, answerId, body, now, expectedRevisionCount,
    });
  }

  /** Finish the session: all answers present, settle allowance. */
  async completeSession(
    ownerId: string,
    sessionId: string,
    now: Date = new Date(),
  ): Promise<Session> {
    const session = await this.requireSession(ownerId, sessionId);
    if (!canTransition(session.status, "submitted")) {
      throw new InvalidSessionTransitionError(
        sessionId, session.status, "submitted",
      );
    }
    const answers = await this.repo.listAnswers(ownerId, sessionId);
    const answered = answers.filter((a) => a.body.trim()).length;
    if (answered < answers.length) {
      throw new IncompleteSessionError(answered, answers.length);
    }
    const reservation = await this.findReservation(ownerId, sessionId);
    if (reservation && reservation.status === "reserved") {
      await this.entitlements.settle(ownerId, reservation.id, now);
    }
    return this.repo.updateSessionStatus(ownerId, sessionId, "submitted", now);
  }

  /** Abandon an active session: release allowance, pilot restored. */
  async abandonSession(
    ownerId: string,
    sessionId: string,
    now: Date = new Date(),
  ): Promise<Session> {
    const session = await this.requireSession(ownerId, sessionId);
    if (!canTransition(session.status, "abandoned")) {
      throw new InvalidSessionTransitionError(
        sessionId, session.status, "abandoned",
      );
    }
    if (this.repo.atomicCreditLifecycle) return this.repo.updateSessionStatus(ownerId, sessionId, "abandoned", now);
    const reservation = await this.findReservation(ownerId, sessionId);
    if (reservation && reservation.status === "reserved") {
      await this.entitlements.release(
        ownerId, reservation.id, "session_abandoned", now,
      );
    }
    return this.repo.updateSessionStatus(ownerId, sessionId, "abandoned", now);
  }

  private async requireSession(
    ownerId: string,
    sessionId: string,
  ): Promise<Session> {
    const session = await this.repo.getSession(ownerId, sessionId);
    if (!session) throw new SessionNotFoundError(sessionId);
    return session;
  }

  private async findReservation(ownerId: string, sessionId: string) {
    const reservations = await this.entitlements.listReservations(ownerId);
    return reservations.find((r) => r.sessionId === sessionId) ?? null;
  }
}

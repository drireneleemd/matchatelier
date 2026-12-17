import {
  DuplicateSessionKeyError,
  type SessionRepository,
} from "./repository";
import { isActiveSession } from "./state";
import {
  AnswerConflictError,
  type QuestionVersion,
  type Session,
  type SessionAnswer,
  type SessionStatus,
} from "./types";

let seq = 0;
const nextId = (prefix: string) => `${prefix}-${++seq}`;

/** In-memory repository for tests. Mirrors RLS owner scoping. */
export class InMemorySessionRepository implements SessionRepository {
  private sessions: Session[] = [];
  private answers: SessionAnswer[] = [];

  constructor(private questions: QuestionVersion[] = []) {}

  async listActiveQuestions(
    slugs: readonly string[],
  ): Promise<QuestionVersion[]> {
    return this.questions.filter(
      (q) => q.isActive && slugs.includes(q.slug),
    );
  }

  async getSession(
    ownerId: string,
    sessionId: string,
  ): Promise<Session | null> {
    return (
      this.sessions.find((s) => s.id === sessionId && s.ownerId === ownerId) ??
      null
    );
  }

  async findSessionByIdempotencyKey(
    ownerId: string,
    idempotencyKey: string,
  ): Promise<Session | null> {
    return (
      this.sessions.find(
        (s) => s.ownerId === ownerId && s.idempotencyKey === idempotencyKey,
      ) ?? null
    );
  }

  async findActiveSession(ownerId: string): Promise<Session | null> {
    const active = this.sessions
      .filter((s) => s.ownerId === ownerId && isActiveSession(s.status))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return active[0] ?? null;
  }

  async listSessions(ownerId: string, limit: number): Promise<Session[]> {
    return this.sessions
      .filter((s) => s.ownerId === ownerId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async createSession(input: {
    ownerId: string;
    idempotencyKey: string;
    questionVersionIds: string[];
    now: Date;
  }): Promise<Session> {
    if (
      this.sessions.some(
        (s) =>
          s.ownerId === input.ownerId &&
          s.idempotencyKey === input.idempotencyKey,
      )
    ) {
      throw new DuplicateSessionKeyError(input.idempotencyKey);
    }
    const session: Session = {
      id: nextId("session"),
      ownerId: input.ownerId,
      status: "in_progress",
      questionCount: input.questionVersionIds.length,
      idempotencyKey: input.idempotencyKey,
      startedAt: input.now,
      submittedAt: null,
      completedAt: null,
      createdAt: input.now,
      updatedAt: input.now,
    };
    this.sessions.push(session);
    input.questionVersionIds.forEach((questionVersionId, i) => {
      this.answers.push({
        id: nextId("answer"),
        ownerId: input.ownerId,
        sessionId: session.id,
        questionVersionId,
        position: i + 1,
        body: "",
        revisionCount: 0,
      });
    });
    return session;
  }

  async deleteSession(ownerId: string, sessionId: string): Promise<void> {
    this.sessions = this.sessions.filter(
      (s) => !(s.id === sessionId && s.ownerId === ownerId),
    );
    this.answers = this.answers.filter(
      (a) => !(a.sessionId === sessionId && a.ownerId === ownerId),
    );
  }

  async updateSessionStatus(
    ownerId: string,
    sessionId: string,
    status: SessionStatus,
    now: Date,
  ): Promise<Session> {
    const session = await this.getSession(ownerId, sessionId);
    if (!session) throw new Error(`Session ${sessionId} not found`);
    session.status = status;
    session.updatedAt = now;
    if (status === "submitted") session.submittedAt = now;
    if (status === "completed") session.completedAt = now;
    return session;
  }

  async listAnswers(
    ownerId: string,
    sessionId: string,
  ): Promise<SessionAnswer[]> {
    return this.answers
      .filter((a) => a.ownerId === ownerId && a.sessionId === sessionId)
      .sort((a, b) => a.position - b.position);
  }

  async listQuestionsByIds(ids: string[]): Promise<QuestionVersion[]> {
    return this.questions.filter((q) => ids.includes(q.id));
  }

  async saveAnswerRevision(input: {
    ownerId: string;
    sessionId: string;
    answerId: string;
    body: string;
    now: Date;
    expectedRevisionCount?: number;
  }): Promise<SessionAnswer> {
    const answer = this.answers.find(
      (a) =>
        a.id === input.answerId &&
        a.ownerId === input.ownerId &&
        a.sessionId === input.sessionId,
    );
    if (!answer) throw new Error(`Answer ${input.answerId} not found`);
    if (input.body === answer.body) return { ...answer };
    if (
      input.expectedRevisionCount !== undefined &&
      input.expectedRevisionCount !== answer.revisionCount
    ) {
      throw new AnswerConflictError(
        answer.id, answer.body, answer.revisionCount,
      );
    }
    answer.body = input.body;
    answer.revisionCount += 1;
    return { ...answer };
  }
}

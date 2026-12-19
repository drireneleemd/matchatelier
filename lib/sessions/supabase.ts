import type { SupabaseClient } from "@supabase/supabase-js";
import {
  type SessionRepository,
} from "./repository";
import {
  AnswerConflictError,
  type QuestionVersion,
  type Session,
  type SessionAnswer,
  type SessionStatus,
} from "./types";

/**
 * Supabase session repository (B05). Uses the signed-in user's client
 * so RLS (own-row policies, migration 20261217000002) enforces
 * ownership on every query; ownerId filters are defense in depth.
 * Answer bodies live in immutable answer_revisions; the latest
 * revision is the current body (autosave/revision UX is B06).
 */

type Row = Record<string, unknown>;

const SESSION_COLUMNS =
  "id,owner_id,status,question_count,idempotency_key,started_at,submitted_at,completed_at,created_at,updated_at";

function toSession(r: Row): Session {
  return {
    id: String(r.id),
    ownerId: String(r.owner_id),
    status: r.status as SessionStatus,
    questionCount: r.question_count == null ? null : Number(r.question_count),
    idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : null,
    startedAt: r.started_at ? new Date(String(r.started_at)) : null,
    submittedAt: r.submitted_at ? new Date(String(r.submitted_at)) : null,
    completedAt: r.completed_at ? new Date(String(r.completed_at)) : null,
    createdAt: new Date(String(r.created_at)),
    updatedAt: new Date(String(r.updated_at)),
  };
}

function toQuestion(r: Row): QuestionVersion {
  return {
    id: String(r.id),
    slug: String(r.slug),
    version: Number(r.version),
    promptEn: String(r.prompt_en),
    category: String(r.category),
    isActive: Boolean(r.is_active),
  };
}

export class SupabaseSessionRepository implements SessionRepository {
  readonly atomicCreditLifecycle = true;
  constructor(private readonly supabase: SupabaseClient) {}

  async v3Access(): Promise<{available:boolean;paid:boolean}> {
    const {data,error}=await this.supabase.rpc("session_v3_access");
    if(error) throw new Error(error.message);
    return data;
  }
  async startV3Session(key:string): Promise<Session> {
    const {data,error}=await this.supabase.rpc("start_session_v3",{p_key:key});
    if(error) throw new Error(error.message);
    return toSession(data as Row);
  }
  async startBankSession(key: string, count: number): Promise<Session> {
    const { data, error } = await this.supabase.rpc("start_bank_session", { p_key: key, p_count: count });
    if (error) throw new Error(error.message);
    return toSession(data as Row);
  }

  async listActiveQuestions(
    slugs: readonly string[],
  ): Promise<QuestionVersion[]> {
    const { data, error } = await this.supabase
      .from("question_versions")
      .select("id,slug,version,prompt_en,category,is_active")
      .in("slug", [...slugs])
      .eq("is_active", true);
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toQuestion);
  }

  async getSession(
    ownerId: string,
    sessionId: string,
  ): Promise<Session | null> {
    const { data, error } = await this.supabase
      .from("sessions").select(SESSION_COLUMNS)
      .eq("id", sessionId).eq("owner_id", ownerId).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? toSession(data as Row) : null;
  }

  async findSessionByIdempotencyKey(
    ownerId: string,
    idempotencyKey: string,
  ): Promise<Session | null> {
    const { data, error } = await this.supabase
      .from("sessions").select(SESSION_COLUMNS)
      .eq("owner_id", ownerId).eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? toSession(data as Row) : null;
  }

  async findActiveSession(ownerId: string): Promise<Session | null> {
    const { data, error } = await this.supabase
      .from("sessions").select(SESSION_COLUMNS)
      .eq("owner_id", ownerId)
      .in("status", ["draft", "in_progress"])
      .order("created_at", { ascending: false })
      .limit(1).maybeSingle();
    if (error) throw new Error(error.message);
    return data ? toSession(data as Row) : null;
  }

  async listSessions(ownerId: string, limit: number): Promise<Session[]> {
    const { data, error } = await this.supabase
      .from("sessions").select(SESSION_COLUMNS)
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toSession);
  }

  async createSession(input: {
    ownerId: string;
    idempotencyKey: string;
    questionVersionIds: string[];
    now: Date;
  }): Promise<Session> {
    const { data, error } = await this.supabase.rpc("start_credit_session", { p_key: input.idempotencyKey, p_questions: input.questionVersionIds });
    if (error) throw new Error(error.message);
    return toSession(data as Row);
  }

  async deleteSession(ownerId: string, sessionId: string): Promise<void> {
    const { error } = await this.supabase
      .from("sessions").delete()
      .eq("id", sessionId).eq("owner_id", ownerId);
    if (error) throw new Error(error.message);
  }

  async updateSessionStatus(
    ownerId: string,
    sessionId: string,
    status: SessionStatus,
    now: Date,
  ): Promise<Session> {
    if (status === "abandoned") {
      const { data, error } = await this.supabase.rpc("abandon_credit_session", { p_session: sessionId });
      if (error) throw new Error(error.message);
      return toSession(data as Row);
    }
    if (status === "submitted" || status === "completed") throw new Error("Legacy completion retired; use confirmed-input A2 delivery.");
    const patch: Row = { status };
    patch.updated_at = now.toISOString();

    const { data, error } = await this.supabase
      .from("sessions").update(patch)
      .eq("id", sessionId).eq("owner_id", ownerId)
      .select(SESSION_COLUMNS).single();
    if (error) throw new Error(error.message);
    return toSession(data as Row);
  }

  async listAnswers(
    ownerId: string,
    sessionId: string,
  ): Promise<SessionAnswer[]> {
    const { data, error } = await this.supabase
      .from("answers")
      .select("id,owner_id,session_id,question_version_id,position,question_prompt_en,question_category")
      .eq("owner_id", ownerId).eq("session_id", sessionId)
      .order("position", { ascending: true });
    if (error) throw new Error(error.message);
    const answers = data as Row[];
    if (answers.length === 0) return [];

    const { data: revisions, error: revError } = await this.supabase
      .from("answer_revisions")
      .select("answer_id,revision_no,body")
      .eq("owner_id", ownerId)
      .in("answer_id", answers.map((a) => String(a.id)))
      .order("revision_no", { ascending: true });
    if (revError) throw new Error(revError.message);

    const latest = new Map<string, { body: string; count: number }>();
    for (const r of revisions as Row[]) {
      const id = String(r.answer_id);
      const prev = latest.get(id);
      latest.set(id, { body: String(r.body), count: (prev?.count ?? 0) + 1 });
    }
    return answers.map((a) => {
      const rev = latest.get(String(a.id));
      return {
        id: String(a.id),
        ownerId: String(a.owner_id),
        sessionId: String(a.session_id),
        questionVersionId: String(a.question_version_id),
        questionPromptEn: a.question_prompt_en == null ? undefined : String(a.question_prompt_en),
        questionCategory: a.question_category == null ? undefined : String(a.question_category),
        position: Number(a.position),
        body: rev?.body ?? "",
        revisionCount: rev?.count ?? 0,
      };
    });
  }

  async listQuestionsByIds(ids: string[]): Promise<QuestionVersion[]> {
    if (ids.length === 0) return [];
    const { data, error } = await this.supabase
      .from("question_versions")
      .select("id,slug,version,prompt_en,category,is_active")
      .in("id", ids);
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toQuestion);
  }

  async saveAnswerRevision(input: {
    ownerId: string;
    sessionId: string;
    answerId: string;
    body: string;
    expectedRevisionCount?: number;
  }): Promise<SessionAnswer> {
    // Verify the answer belongs to this session/owner (RLS + filter),
    // then append the next revision. A stale expectedRevisionCount
    // (another tab saved first) is a conflict, never a clobber; an
    // unchanged body appends no duplicate revision.
    for (let attempt = 0; attempt < 2; attempt++) {
      const answers = await this.listAnswers(input.ownerId, input.sessionId);
      const answer = answers.find((a) => a.id === input.answerId);
      if (!answer) throw new Error(`Answer ${input.answerId} not found`);
      if (input.body === answer.body) return answer;
      if (
        input.expectedRevisionCount !== undefined &&
        input.expectedRevisionCount !== answer.revisionCount
      ) {
        throw new AnswerConflictError(
          answer.id, answer.body, answer.revisionCount,
        );
      }
      const { error } = await this.supabase.from("answer_revisions").insert({
        owner_id: input.ownerId,
        answer_id: input.answerId,
        revision_no: answer.revisionCount + 1,
        body: input.body,
      });
      if (!error) {
        return {
          ...answer,
          body: input.body,
          revisionCount: answer.revisionCount + 1,
        };
      }
      if (error.code !== "23505") throw new Error(error.message);
      // Revision race: someone inserted between our read and write.
      // With an expected revision this is a conflict (next loop
      // re-reads and throws it); without one, retry once.
      if (attempt === 1) {
        const fresh = (await this.listAnswers(input.ownerId, input.sessionId))
          .find((a) => a.id === input.answerId);
        if (fresh && fresh.body === input.body) return fresh;
        if (fresh && input.expectedRevisionCount !== undefined) {
          throw new AnswerConflictError(
            fresh.id, fresh.body, fresh.revisionCount,
          );
        }
        throw new Error(error.message);
      }
    }
    throw new Error("Could not save answer.");
  }
}

import type { SupabaseClient } from "@supabase/supabase-js";
import {
  parseAnswerFeedback,
  parseSessionSummary,
} from "@/lib/ai/schema";
import type { FeedbackLanguage, TokenUsage } from "@/lib/ai/types";
import {
  DuplicateJobKeyError,
  type FeedbackRepository,
} from "./repository";
import type {
  FeedbackJob,
  FeedbackReport,
  JobStatus,
  StoredAnswerFeedback,
} from "./types";

/**
 * Supabase feedback repository (B07/B08). jobs/reports/
 * answer_feedback/audit_events are server-managed (RLS select-own
 * only), so this uses the service-role client; every query is
 * scoped by ownerId from the verified auth session (defense in
 * depth, same rule as lib/entitlements/supabase.ts).
 *
 * Storage mapping: reports.summary jsonb = { summary, language };
 * answer_feedback.feedback jsonb = { feedback, position,
 * questionEn, answerBody } snapshot so a report is self-contained.
 * AI cost ledger = audit_events event_type 'ai_usage'.
 */

type Row = Record<string, unknown>;

const JOB_COLUMNS =
  "id,owner_id,session_id,status,idempotency_key,provider,model,error_code,created_at,updated_at";

function toJob(r: Row): FeedbackJob {
  return {
    id: String(r.id),
    ownerId: String(r.owner_id),
    sessionId: String(r.session_id),
    status: r.status as JobStatus,
    idempotencyKey: String(r.idempotency_key),
    provider: r.provider ? String(r.provider) : null,
    model: r.model ? String(r.model) : null,
    errorCode: r.error_code ? String(r.error_code) : null,
    createdAt: new Date(String(r.created_at)),
    updatedAt: new Date(String(r.updated_at)),
  };
}

export class SupabaseFeedbackRepository implements FeedbackRepository {
  constructor(private readonly supabase: SupabaseClient) {}

  async getFeedbackLanguage(ownerId: string): Promise<FeedbackLanguage> {
    const { data, error } = await this.supabase
      .from("profiles")
      .select("feedback_language")
      .eq("id", ownerId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data?.feedback_language === "zh-Hant" ? "zh-Hant" : "en";
  }

  async findJobByKey(
    ownerId: string,
    idempotencyKey: string,
  ): Promise<FeedbackJob | null> {
    const { data, error } = await this.supabase
      .from("jobs")
      .select(JOB_COLUMNS)
      .eq("owner_id", ownerId)
      .eq("idempotency_key", idempotencyKey)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ? toJob(data as Row) : null;
  }

  async createJob(input: {
    ownerId: string;
    sessionId: string;
    idempotencyKey: string;
    provider: string;
    model: string;
    promptVersion: string;
    rubricVersion: string;
    schemaVersion: string;
  }): Promise<FeedbackJob> {
    const { data, error } = await this.supabase
      .from("jobs")
      .insert({
        owner_id: input.ownerId,
        session_id: input.sessionId,
        kind: "analyze_session",
        status: "queued",
        idempotency_key: input.idempotencyKey,
        provider: input.provider,
        model: input.model,
        prompt_version: input.promptVersion,
        rubric_version: input.rubricVersion,
        schema_version: input.schemaVersion,
      })
      .select(JOB_COLUMNS)
      .single();
    if (error) {
      if (error.code === "23505") {
        throw new DuplicateJobKeyError(input.idempotencyKey);
      }
      throw new Error(error.message);
    }
    return toJob(data as Row);
  }

  async updateJob(
    ownerId: string,
    jobId: string,
    patch: { status: JobStatus; errorCode?: string | null },
  ): Promise<FeedbackJob> {
    const row: Row = { status: patch.status };
    if (patch.errorCode !== undefined) row.error_code = patch.errorCode;
    const { data, error } = await this.supabase
      .from("jobs")
      .update(row)
      .eq("id", jobId)
      .eq("owner_id", ownerId)
      .select(JOB_COLUMNS)
      .single();
    if (error) throw new Error(error.message);
    return toJob(data as Row);
  }

  async countAttempts(ownerId: string, jobId: string): Promise<number> {
    const { count, error } = await this.supabase
      .from("job_attempts")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", ownerId)
      .eq("job_id", jobId);
    if (error) throw new Error(error.message);
    return count ?? 0;
  }

  async startAttempt(input: {
    ownerId: string;
    jobId: string;
    attemptNo: number;
  }): Promise<void> {
    const { error } = await this.supabase.from("job_attempts").insert({
      owner_id: input.ownerId,
      job_id: input.jobId,
      attempt_no: input.attemptNo,
      status: "running",
    });
    if (error) throw new Error(error.message);
  }

  async finishAttempt(input: {
    ownerId: string;
    jobId: string;
    attemptNo: number;
    status: "succeeded" | "failed";
    latencyMs: number;
    usage: Record<string, unknown>;
    errorCode?: string | null;
    now: Date;
  }): Promise<void> {
    const { error } = await this.supabase
      .from("job_attempts")
      .update({
        status: input.status,
        latency_ms: input.latencyMs,
        usage: input.usage,
        error_code: input.errorCode ?? null,
        finished_at: input.now.toISOString(),
      })
      .eq("owner_id", input.ownerId)
      .eq("job_id", input.jobId)
      .eq("attempt_no", input.attemptNo);
    if (error) throw new Error(error.message);
  }

  async findReportBySession(
    ownerId: string,
    sessionId: string,
  ): Promise<FeedbackReport | null> {
    const { data, error } = await this.supabase
      .from("reports")
      .select(
        "id,owner_id,session_id,version,summary,provider,model,created_at",
      )
      .eq("owner_id", ownerId)
      .eq("session_id", sessionId)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;
    const row = data as Row;

    const { data: feedbackRows, error: fbError } = await this.supabase
      .from("answer_feedback")
      .select("answer_id,feedback")
      .eq("owner_id", ownerId)
      .eq("report_id", String(row.id));
    if (fbError) throw new Error(fbError.message);

    const answers: StoredAnswerFeedback[] = (feedbackRows as Row[])
      .map((r) => {
        const snap = r.feedback as Row;
        return {
          answerId: String(r.answer_id),
          position: Number(snap.position),
          questionEn: String(snap.questionEn),
          answerBody: String(snap.answerBody),
          feedback: parseAnswerFeedback(snap.feedback),
        };
      })
      .sort((a, b) => a.position - b.position);

    const summarySnap = row.summary as Row;
    return {
      id: String(row.id),
      ownerId: String(row.owner_id),
      sessionId: String(row.session_id),
      version: Number(row.version),
      summary: parseSessionSummary(summarySnap.summary),
      language: summarySnap.language === "zh-Hant" ? "zh-Hant" : "en",
      provider: row.provider ? String(row.provider) : null,
      model: row.model ? String(row.model) : null,
      createdAt: new Date(String(row.created_at)),
      answers,
    };
  }

  async createReport(input: {
    ownerId: string;
    sessionId: string;
    report: Omit<FeedbackReport, "id" | "ownerId" | "sessionId" | "createdAt">;
  }): Promise<FeedbackReport> {
    const existing = await this.findReportBySession(
      input.ownerId,
      input.sessionId,
    );
    if (existing) return existing;

    const { data, error } = await this.supabase
      .from("reports")
      .insert({
        owner_id: input.ownerId,
        session_id: input.sessionId,
        version: input.report.version,
        summary: {
          summary: input.report.summary,
          language: input.report.language,
        },
        provider: input.report.provider,
        model: input.report.model,
      })
      .select("id,created_at")
      .single();
    if (error) {
      if (error.code === "23505") {
        const raced = await this.findReportBySession(
          input.ownerId,
          input.sessionId,
        );
        if (raced) return raced;
      }
      throw new Error(error.message);
    }
    const reportId = String((data as Row).id);

    const { error: fbError } = await this.supabase
      .from("answer_feedback")
      .insert(
        input.report.answers.map((a) => ({
          owner_id: input.ownerId,
          report_id: reportId,
          answer_id: a.answerId,
          feedback: {
            feedback: a.feedback,
            position: a.position,
            questionEn: a.questionEn,
            answerBody: a.answerBody,
          },
          suggested_sentence_en: a.feedback.suggestedReplacementEn,
          explanation: a.feedback.whatToImprove,
        })),
      );
    if (fbError) {
      // Roll back the report shell; never show a partial report.
      await this.supabase
        .from("reports")
        .delete()
        .eq("id", reportId)
        .eq("owner_id", input.ownerId);
      throw new Error(fbError.message);
    }

    return {
      ...input.report,
      id: reportId,
      ownerId: input.ownerId,
      sessionId: input.sessionId,
      createdAt: new Date(String((data as Row).created_at)),
    };
  }

  async recordAiUsage(input: {
    ownerId: string;
    sessionId: string;
    provider: string;
    model: string;
    callKind: "analyze_answer" | "summarize_session";
    usage: TokenUsage;
  }): Promise<void> {
    const { error } = await this.supabase.from("audit_events").insert({
      owner_id: input.ownerId,
      actor_id: input.ownerId,
      event_type: "ai_usage",
      entity_type: "session",
      entity_id: input.sessionId,
      metadata: {
        provider: input.provider,
        model: input.model,
        callKind: input.callKind,
        inputTokens: input.usage.inputTokens,
        outputTokens: input.usage.outputTokens,
        estimatedCostUsd: input.usage.estimatedCostUsd,
      },
    });
    if (error) throw new Error(error.message);
  }

  async sumAiCostUsdSince(since: Date): Promise<number> {
    const { data, error } = await this.supabase
      .from("audit_events")
      .select("metadata")
      .eq("event_type", "ai_usage")
      .gte("created_at", since.toISOString());
    if (error) throw new Error(error.message);
    return (data as Row[]).reduce((sum, r) => {
      const cost = Number((r.metadata as Row)?.estimatedCostUsd);
      return sum + (Number.isFinite(cost) ? cost : 0);
    }, 0);
  }
}

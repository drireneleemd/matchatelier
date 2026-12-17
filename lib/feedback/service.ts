import type { AiConfig } from "@/lib/ai/config";
import { estimateSessionCostUsd } from "@/lib/ai/pricing";
import {
  PROMPT_VERSION,
  RUBRIC_VERSION,
  SCHEMA_VERSION,
  type AiProvider,
  type TokenUsage,
} from "@/lib/ai/types";
import type { SessionRepository } from "@/lib/sessions/repository";
import { SessionNotFoundError } from "@/lib/sessions/types";
import {
  DuplicateJobKeyError,
  type FeedbackRepository,
} from "./repository";
import {
  CAP_EXCEEDED_MESSAGE,
  FAILED_MESSAGE,
  NOT_CONFIGURED_MESSAGE,
  type FeedbackJob,
  type FeedbackState,
  type StoredAnswerFeedback,
} from "./types";

/**
 * Feedback generation service (B07 jobs + B08 analysis).
 * Server-only; ownerId always from the verified auth session.
 *
 * MVP execution model (documented, no new infra): the job row is
 * created durably first, then processed inline within the finish /
 * retry request. State is surfaced from jobs + session status, so
 * a crashed request leaves a visible failed/running job the user
 * can retry; regeneration is idempotent per session (one report).
 *
 * Cost controls: per-session token budget, per-call max output
 * tokens (provider), and a global monthly USD cap checked before
 * starting and tracked from audit_events ai_usage entries.
 */
export class FeedbackService {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly repo: FeedbackRepository,
    private readonly provider: AiProvider | null,
    private readonly config: AiConfig,
    private readonly unavailableReason: string | null = null,
  ) {}

  private jobKey(sessionId: string): string {
    return `analyze-session:${sessionId}:v1`;
  }

  /** Current UI state without triggering generation. */
  async getFeedbackState(
    ownerId: string,
    sessionId: string,
  ): Promise<FeedbackState> {
    const session = await this.sessions.getSession(ownerId, sessionId);
    if (!session) throw new SessionNotFoundError(sessionId);
    const report = await this.repo.findReportBySession(ownerId, sessionId);
    if (report) return { kind: "ready", report };
    const job = await this.repo.findJobByKey(ownerId, this.jobKey(sessionId));
    if (job?.status === "running" || job?.status === "queued") {
      return { kind: "processing" };
    }
    if (job?.status === "failed") {
      if (job.errorCode === "ai_cap_exceeded") {
        return { kind: "cap_exceeded", message: CAP_EXCEEDED_MESSAGE };
      }
      if (job.errorCode === "ai_not_configured") {
        return { kind: "not_configured", message: NOT_CONFIGURED_MESSAGE };
      }
      return { kind: "failed", message: FAILED_MESSAGE };
    }
    if (session.status === "analyzing") return { kind: "processing" };
    if (session.status === "failed") {
      return { kind: "failed", message: FAILED_MESSAGE };
    }
    return { kind: "not_started" };
  }

  /**
   * Generate (or return existing) feedback for a submitted session.
   * Safe to call repeatedly: ready reports return as-is, a running
   * job reports processing, a failed job retries with a new attempt.
   */
  async generateFeedback(
    ownerId: string,
    sessionId: string,
    now: Date = new Date(),
  ): Promise<FeedbackState> {
    const session = await this.sessions.getSession(ownerId, sessionId);
    if (!session) throw new SessionNotFoundError(sessionId);

    const existing = await this.repo.findReportBySession(ownerId, sessionId);
    if (existing) return { kind: "ready", report: existing };

    if (!this.provider) {
      return {
        kind: "not_configured",
        message: this.unavailableReason ?? NOT_CONFIGURED_MESSAGE,
      };
    }
    if (!["submitted", "analyzing", "failed"].includes(session.status)) {
      return { kind: "not_started" };
    }

    // Monthly cap pre-check (global, all users).
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const spent = await this.repo.sumAiCostUsdSince(monthStart);
    const estimate = estimateSessionCostUsd(
      this.config.model,
      this.config.sessionTokenBudget,
    );
    if (spent + estimate > this.config.monthlyCapUsd) {
      const job = await this.ensureJob(ownerId, sessionId, now);
      if (job.status !== "succeeded") {
        await this.repo.updateJob(ownerId, job.id, {
          status: "failed",
          errorCode: "ai_cap_exceeded",
          now,
        });
      }
      return { kind: "cap_exceeded", message: CAP_EXCEEDED_MESSAGE };
    }

    const job = await this.ensureJob(ownerId, sessionId, now);
    if (job.status === "running") return { kind: "processing" };
    if (job.status === "succeeded") {
      const report = await this.repo.findReportBySession(ownerId, sessionId);
      return report
        ? { kind: "ready", report }
        : { kind: "failed", message: FAILED_MESSAGE };
    }

    const attemptNo = (await this.repo.countAttempts(ownerId, job.id)) + 1;
    const started = Date.now();
    await this.repo.updateJob(ownerId, job.id, {
      status: "running",
      errorCode: null,
      now,
    });
    await this.repo.startAttempt({ ownerId, jobId: job.id, attemptNo, now });
    if (session.status !== "analyzing") {
      await this.sessions.updateSessionStatus(
        ownerId, sessionId, "analyzing", now,
      );
    }

    const totals: TokenUsage = {
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
    };
    try {
      const language = await this.repo.getFeedbackLanguage(ownerId);
      const answers = await this.sessions.listAnswers(ownerId, sessionId);
      const questions = new Map(
        (await this.sessions.listQuestionsByIds(
          answers.map((a) => a.questionVersionId),
        )).map((q) => [q.id, q]),
      );

      const stored: StoredAnswerFeedback[] = [];
      for (const answer of answers) {
        const question = questions.get(answer.questionVersionId);
        if (!question) throw new Error("Question snapshot missing");
        const result = await this.withValidationRetry(() =>
          this.provider!.analyzeAnswer({
            questionEn: question.promptEn,
            answerBody: answer.body,
            language,
            maxOutputTokens: this.config.maxOutputTokens,
          }),
        );
        await this.recordUsage(
          ownerId, sessionId, "analyze_answer", result.usage, totals, now,
        );
        this.enforceBudget(totals);
        stored.push({
          answerId: answer.id,
          position: answer.position,
          questionEn: question.promptEn,
          answerBody: answer.body,
          feedback: result.data,
        });
      }

      const summaryResult = await this.withValidationRetry(() =>
        this.provider!.summarizeSession({
          items: stored.map((s) => ({
            questionEn: s.questionEn,
            answerBody: s.answerBody,
            feedback: s.feedback,
          })),
          language,
          maxOutputTokens: this.config.maxOutputTokens,
        }),
      );
      await this.recordUsage(
        ownerId, sessionId, "summarize_session", summaryResult.usage,
        totals, now,
      );
      this.enforceBudget(totals);

      const report = await this.repo.createReport({
        ownerId,
        sessionId,
        report: {
          version: 1,
          summary: summaryResult.data,
          language,
          provider: this.provider.name,
          model: this.provider.model,
          answers: stored,
        },
        now,
      });

      await this.repo.finishAttempt({
        ownerId, jobId: job.id, attemptNo, status: "succeeded",
        latencyMs: Date.now() - started,
        usage: { ...totals },
        now: new Date(),
      });
      await this.repo.updateJob(ownerId, job.id, {
        status: "succeeded", errorCode: null, now: new Date(),
      });
      await this.sessions.updateSessionStatus(
        ownerId, sessionId, "completed", new Date(),
      );
      return { kind: "ready", report };
    } catch (err) {
      const errorCode =
        err instanceof Error && "code" in err
          ? String((err as { code: unknown }).code)
          : "ai_generation_failed";
      await this.repo.finishAttempt({
        ownerId, jobId: job.id, attemptNo, status: "failed",
        latencyMs: Date.now() - started,
        usage: { ...totals },
        errorCode,
        now: new Date(),
      }).catch(() => {});
      await this.repo.updateJob(ownerId, job.id, {
        status: "failed", errorCode, now: new Date(),
      }).catch(() => {});
      await this.sessions.updateSessionStatus(
        ownerId, sessionId, "failed", new Date(),
      ).catch(() => {});
      return { kind: "failed", message: FAILED_MESSAGE };
    }
  }

  private async ensureJob(
    ownerId: string,
    sessionId: string,
    now: Date,
  ): Promise<FeedbackJob> {
    const key = this.jobKey(sessionId);
    const existing = await this.repo.findJobByKey(ownerId, key);
    if (existing) return existing;
    try {
      return await this.repo.createJob({
        ownerId,
        sessionId,
        idempotencyKey: key,
        provider: this.provider!.name,
        model: this.provider!.model,
        promptVersion: PROMPT_VERSION,
        rubricVersion: RUBRIC_VERSION,
        schemaVersion: SCHEMA_VERSION,
        now,
      });
    } catch (err) {
      if (err instanceof DuplicateJobKeyError) {
        const raced = await this.repo.findJobByKey(ownerId, key);
        if (raced) return raced;
      }
      throw err;
    }
  }

  /** One retry when output fails schema/guardrail validation. */
  private async withValidationRetry<T>(call: () => Promise<T>): Promise<T> {
    try {
      return await call();
    } catch (err) {
      const code =
        err instanceof Error && "code" in err
          ? String((err as { code: unknown }).code)
          : "";
      if (code === "ai_output_invalid" || code === "ai_bad_json") {
        return call();
      }
      throw err;
    }
  }

  private async recordUsage(
    ownerId: string,
    sessionId: string,
    callKind: "analyze_answer" | "summarize_session",
    usage: TokenUsage,
    totals: TokenUsage,
    now: Date,
  ): Promise<void> {
    totals.inputTokens += usage.inputTokens;
    totals.outputTokens += usage.outputTokens;
    totals.estimatedCostUsd += usage.estimatedCostUsd;
    await this.repo.recordAiUsage({
      ownerId,
      sessionId,
      provider: this.provider!.name,
      model: this.provider!.model,
      callKind,
      usage,
      now,
    });
  }

  private enforceBudget(totals: TokenUsage): void {
    if (
      totals.inputTokens + totals.outputTokens >
      this.config.sessionTokenBudget
    ) {
      const err = new Error("Session token budget exceeded");
      (err as { code?: string }).code = "ai_session_budget_exceeded";
      throw err;
    }
  }
}

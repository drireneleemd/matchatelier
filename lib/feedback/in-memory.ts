import type { FeedbackLanguage, TokenUsage } from "@/lib/ai/types";
import {
  DuplicateJobKeyError,
  type FeedbackRepository,
} from "./repository";
import type { FeedbackJob, FeedbackReport, JobStatus } from "./types";

let seq = 0;
const nextId = (prefix: string) => `${prefix}-${++seq}`;

/** In-memory repository for tests. Mirrors owner scoping. */
export class InMemoryFeedbackRepository implements FeedbackRepository {
  jobs: FeedbackJob[] = [];
  reports: FeedbackReport[] = [];
  attempts: { jobId: string; attemptNo: number; status: string }[] = [];
  usageEntries: { usage: TokenUsage; now: Date }[] = [];
  languages = new Map<string, FeedbackLanguage>();

  async getFeedbackLanguage(ownerId: string): Promise<FeedbackLanguage> {
    return this.languages.get(ownerId) ?? "en";
  }

  async findJobByKey(ownerId: string, key: string) {
    return (
      this.jobs.find(
        (j) => j.ownerId === ownerId && j.idempotencyKey === key,
      ) ?? null
    );
  }

  async createJob(input: {
    ownerId: string;
    sessionId: string;
    idempotencyKey: string;
    provider: string;
    model: string;
    now: Date;
  }): Promise<FeedbackJob> {
    if (
      this.jobs.some(
        (j) =>
          j.ownerId === input.ownerId &&
          j.idempotencyKey === input.idempotencyKey,
      )
    ) {
      throw new DuplicateJobKeyError(input.idempotencyKey);
    }
    const job: FeedbackJob = {
      id: nextId("job"),
      ownerId: input.ownerId,
      sessionId: input.sessionId,
      status: "queued",
      idempotencyKey: input.idempotencyKey,
      provider: input.provider,
      model: input.model,
      errorCode: null,
      createdAt: input.now,
      updatedAt: input.now,
    };
    this.jobs.push(job);
    return job;
  }

  async updateJob(
    ownerId: string,
    jobId: string,
    patch: { status: JobStatus; errorCode?: string | null; now: Date },
  ): Promise<FeedbackJob> {
    const job = this.jobs.find(
      (j) => j.id === jobId && j.ownerId === ownerId,
    );
    if (!job) throw new Error(`Job ${jobId} not found`);
    job.status = patch.status;
    if (patch.errorCode !== undefined) job.errorCode = patch.errorCode;
    job.updatedAt = patch.now;
    return job;
  }

  async countAttempts(_ownerId: string, jobId: string): Promise<number> {
    return this.attempts.filter((a) => a.jobId === jobId).length;
  }

  async startAttempt(input: { jobId: string; attemptNo: number }) {
    this.attempts.push({
      jobId: input.jobId,
      attemptNo: input.attemptNo,
      status: "running",
    });
  }

  async finishAttempt(input: {
    jobId: string;
    attemptNo: number;
    status: "succeeded" | "failed";
  }) {
    const attempt = this.attempts.find(
      (a) => a.jobId === input.jobId && a.attemptNo === input.attemptNo,
    );
    if (attempt) attempt.status = input.status;
  }

  async findReportBySession(ownerId: string, sessionId: string) {
    return (
      this.reports.find(
        (r) => r.ownerId === ownerId && r.sessionId === sessionId,
      ) ?? null
    );
  }

  async createReport(input: {
    ownerId: string;
    sessionId: string;
    report: Omit<FeedbackReport, "id" | "ownerId" | "sessionId" | "createdAt">;
    now: Date;
  }): Promise<FeedbackReport> {
    const existing = await this.findReportBySession(
      input.ownerId,
      input.sessionId,
    );
    if (existing) return existing;
    const report: FeedbackReport = {
      ...input.report,
      id: nextId("report"),
      ownerId: input.ownerId,
      sessionId: input.sessionId,
      createdAt: input.now,
    };
    this.reports.push(report);
    return report;
  }

  async recordAiUsage(input: { usage: TokenUsage; now: Date }) {
    this.usageEntries.push({ usage: input.usage, now: input.now });
  }

  async sumAiCostUsdSince(since: Date): Promise<number> {
    return this.usageEntries
      .filter((e) => e.now >= since)
      .reduce((sum, e) => sum + e.usage.estimatedCostUsd, 0);
  }
}

/** ADR-0014. Pure policy, not proof of payment or a client authorization boundary. */
export const SESSION_POLICY_VERSION = 3;
export const SESSION_RECORDED_TIME_CAP_MS = 30 * 60 * 1000;
export const MIN_COMPREHENSIVE_ANSWERS = 5;
export const FREE_SESSION_ALLOWANCE = 1;

export interface CompletedAnswerEvidence {
  answerId: string;
  completed: boolean;
  confirmed: boolean;
  confirmedText: string;
}
export function completedAnswerCount(answers: readonly CompletedAnswerEvidence[]): number {
  const ids = new Set<string>();
  for (const answer of answers) {
    if (answer.answerId.trim() && answer.completed && answer.confirmed && answer.confirmedText.trim()) ids.add(answer.answerId);
  }
  return ids.size;
}
export function sessionReviewAccess(completed: number, paid: boolean) {
  if (!Number.isSafeInteger(completed) || completed < 0) throw new Error("invalid_completed_answer_count");
  if (typeof paid !== "boolean") throw new Error("invalid_paid_entitlement");
  const enoughData = completed >= MIN_COMPREHENSIVE_ANSWERS;
  return {
    enoughData,
    perQuestionFeedback: completed > 0,
    comprehensiveReview: paid && enoughData,
    assessmentScore: paid && enoughData,
    upgradeRequired: !paid,
    missingAnswers: Math.max(0, MIN_COMPREHENSIVE_ANSWERS - completed),
    state: !paid ? "upgrade_required" as const : enoughData ? "eligible" as const : "insufficient_data" as const,
  };
}
export function sessionRecordingPolicy(usedMs: number, stopped: boolean) {
  if (!Number.isSafeInteger(usedMs) || usedMs < 0) throw new Error("invalid_recorded_duration");
  return {
    remainingMs: Math.max(0, SESSION_RECORDED_TIME_CAP_MS - usedMs),
    canContinue: !stopped && usedMs < SESSION_RECORDED_TIME_CAP_MS,
    questionLimit: null,
  };
}
/** Logical calls only; not a price estimate or permission to exceed provider budgets. */
export function analysisCallCount(completed: number, paid: boolean): number {
  const access = sessionReviewAccess(completed, paid);
  return completed + (access.comprehensiveReview ? 1 : 0);
}

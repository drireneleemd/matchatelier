export const QUESTION_CREDITS_PER_SESSION = 6;
export function parseQuestionCount(value: unknown): number {
 if ((typeof value !== "number" && typeof value !== "string") || !/^[1-6]$/.test(String(value))) throw new Error("Choose between 1 and 6 questions.");
 return Number(value);
}
export function summaryEligible(completed: number): boolean { return Number.isInteger(completed) && completed >= 5; }

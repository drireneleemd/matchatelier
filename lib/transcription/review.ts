export interface TranscriptReview {
 id: string; attemptId: string; answerId: string; rawText: string;
 confirmedText: string | null; revision: number; durationMs: number;
}

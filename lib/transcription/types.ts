export interface TranscriptionInput {
  audio: Blob;
  filename: string;
}
export interface TranscriptionResult {
  text: string;
  provider: "openai" | "groq";
  model: string;
  requestId: string | null;
  billedDurationSeconds?: number | null;
}
export interface TranscriptionProvider {
  readonly name: "openai" | "groq";
  readonly model: string;
  transcribe(input: TranscriptionInput): Promise<TranscriptionResult>;
}
export class TranscriptionError extends Error {
  constructor(readonly code: string, readonly retryable: boolean) {
    super(code);
    this.name = "TranscriptionError";
  }
}

import { reportedDurationSeconds } from "./billing";
import { TranscriptionError, type TranscriptionInput, type TranscriptionProvider, type TranscriptionResult } from "./types";

export const VERBATIM_PROMPT = "Verbatim interview speech, including audible um, uh, erm, repetitions, false starts, and incomplete sentences. Preserve the speaker's words without polishing or adding words.";
const LIMIT_BYTES = 25_000_000;
const TYPES = new Set(["audio/webm", "audio/mp4", "audio/wav", "audio/mpeg", "audio/ogg", "audio/flac"]);

abstract class MultipartTranscriptionProvider implements TranscriptionProvider {
  abstract readonly name: "openai" | "groq";
  abstract readonly model: string;
  abstract readonly endpoint: string;
  constructor(private readonly apiKey: string, private readonly fetchFn: typeof fetch = fetch) {}
  async transcribe(input: TranscriptionInput): Promise<TranscriptionResult> {
    const mime = input.audio.type.split(";")[0];
    if (!input.audio.size || input.audio.size > LIMIT_BYTES || !TYPES.has(mime) ||
      !/^[a-zA-Z0-9_-]+\.(webm|mp4|wav|mp3|ogg|flac)$/.test(input.filename)) {
      throw new TranscriptionError("transcription_invalid_audio", false);
    }
    const body = new FormData();
    body.set("file", input.audio, input.filename);
    body.set("model", this.model);
    body.set("response_format", "json");
    body.set("prompt", VERBATIM_PROMPT);
    let response: Response;
    try {
      response = await this.fetchFn(this.endpoint, {
        method: "POST", headers: { Authorization: `Bearer ${this.apiKey}` },
        body, signal: AbortSignal.timeout(90_000),
      });
    } catch {
      // Unknown provider outcome: caller must retain its cost hold before retry.
      throw new TranscriptionError("transcription_outcome_unknown", true);
    }
    if (!response.ok) throw new TranscriptionError(
      `transcription_http_${response.status}`, response.status === 429 || response.status >= 500);
    let payload: unknown;
    try { payload = await response.json(); }
    catch { throw new TranscriptionError("transcription_bad_response", true); }
    if (!payload || typeof payload !== "object" || !("text" in payload) ||
      typeof payload.text !== "string" || payload.text.length > 100_000) {
      throw new TranscriptionError("transcription_bad_response", true);
    }
    // Empty speech is valid; do not invent text or remove disfluencies.
    return { text: payload.text, provider: this.name, model: this.model,
      requestId: response.headers.get("x-request-id"), billedDurationSeconds: reportedDurationSeconds(payload as Record<string,unknown>) };
  }
}
export class OpenAiTranscriptionProvider extends MultipartTranscriptionProvider {
  readonly name = "openai" as const;
  readonly model = "gpt-transcribe";
  readonly endpoint = "https://api.openai.com/v1/audio/transcriptions";
}
export class GroqTranscriptionProvider extends MultipartTranscriptionProvider {
  readonly name = "groq" as const;
  readonly model = "whisper-large-v3";
  readonly endpoint = "https://api.groq.com/openai/v1/audio/transcriptions";
}
export function createTranscriptionProvider(
  env: Record<string, string | undefined> = process.env,
  fetchFn: typeof fetch = fetch,
): TranscriptionProvider {
  const name = env.TRANSCRIPTION_PROVIDER?.trim().toLowerCase() || "groq";
  if (name !== "openai" && name !== "groq") throw new TranscriptionError("transcription_provider_unsupported", false);
  const key = (name === "openai" ? env.OPENAI_API_KEY : env.GROQ_API_KEY)?.trim();
  if (!key) throw new TranscriptionError("transcription_not_configured", false);
  return name === "openai" ? new OpenAiTranscriptionProvider(key, fetchFn) : new GroqTranscriptionProvider(key, fetchFn);
}

/** Lazy fallback: a missing OpenAI key must not prevent healthy Groq calls. */
export function createTranscriptionFallback(
  env: Record<string, string | undefined> = process.env,
  fetchFn: typeof fetch = fetch,
): () => TranscriptionProvider {
  return () => createTranscriptionProvider({ ...env, TRANSCRIPTION_PROVIDER: "openai" }, fetchFn);
}
export function canFallbackToOpenAi(error: unknown): boolean {
  return error instanceof TranscriptionError && (
    /^transcription_http_[45][0-9]{2}$/.test(error.code) ||
    ["transcription_outcome_unknown", "transcription_bad_response"].includes(error.code)
  );
}

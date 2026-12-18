import { TranscriptionError } from "./types";

export type DurationProvider = "groq" | "openai";
export function billedSeconds(durationMs: number, provider: DurationProvider): number {
  if (!Number.isSafeInteger(durationMs) || durationMs <= 0 || durationMs > 1_802_000)
    throw new TranscriptionError("transcription_duration_invalid", false);
  return Math.max(provider === "groq" ? 10 : 1, Math.ceil(durationMs / 1000));
}
export function durationReservation(durationMs: number, provider: DurationProvider,
  env: Record<string,string|undefined>): number {
  if(env.A2_BILLING_ENVELOPE_APPROVED!=="true") throw new TranscriptionError("transcription_billing_not_reviewed",false);
  const key = provider === "groq" ? "A2_GROQ_MICROUSD_PER_BILLED_SECOND" : "A2_OPENAI_MICROUSD_PER_BILLED_SECOND";
  const raw = env[key];
  const rate = raw && /^[1-9][0-9]*$/.test(raw) ? Number(raw) : NaN;
  const floor = provider === "groq" ? 31 : 75;
  const ceiling = Number(env.TRANSCRIPTION_CALL_CEILING_MICROUSD);
  const amount = billedSeconds(durationMs, provider) * rate;
  if (!Number.isSafeInteger(rate) || rate < floor || !Number.isSafeInteger(amount) ||
      !Number.isSafeInteger(ceiling) || ceiling <= 0 || ceiling > 1_000_000 || amount > ceiling)
    throw new TranscriptionError("transcription_billing_not_reviewed", false);
  return amount;
}
/** Only explicit duration billing usage is reconcilable with the approved duration tariff.
 * A token usage response is not zero cost, and media duration is not billed usage. */
export function reportedDurationSeconds(payload: Record<string,unknown>): number | null {
  const usage = payload.usage;
  if (!usage || typeof usage !== "object") return null;
  const u = usage as Record<string,unknown>;
  return u.type === "duration" && typeof u.seconds === "number" &&
    Number.isFinite(u.seconds) && u.seconds > 0 ? u.seconds : null;
}

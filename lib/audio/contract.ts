import { PILOT_MAX_RECORDED_SECONDS } from "@/lib/pilot";
export const AUDIO_BUCKET = "interview-audio";
export const RECORDING_CONSENT_VERSION = "recording-2026-12-17";
// Director-approved wording supplied verbatim by PM; see ADR-0007.
export const RECORDING_CONSENT_COPY = "I understand this session records my voice. My recordings are stored privately, used to transcribe my answers and generate feedback, and raw audio is deleted after 7 days. I can replay or re-record each answer before submitting.";
export const RECORDING_CONSENT_LABEL = "I agree to recording for this session.";
export const AUDIO_MAX_BYTES = 25 * 1024 * 1024;
export const AUDIO_MIMES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"] as const;
export function remainingMs(usedMs: number) {
  if (!Number.isFinite(usedMs) || usedMs < 0) throw new Error("Invalid recording duration");
  return Math.max(0, PILOT_MAX_RECORDED_SECONDS * 1000 - usedMs);
}
export function validateMedia(size: number, mime: string) {
  if (!Number.isSafeInteger(size) || size <= 0 || size > AUDIO_MAX_BYTES) throw new Error("Invalid audio size");
  if (!(AUDIO_MIMES as readonly string[]).includes(mime)) throw new Error("Unsupported audio format");
}
export function isExpired(expiresAt: string, now = Date.now()) {
  const expiry = Date.parse(expiresAt);
  return !Number.isFinite(expiry) || expiry <= now;
}

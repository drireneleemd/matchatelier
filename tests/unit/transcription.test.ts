import { describe, it, expect, vi } from "vitest";
import { createTranscriptionProvider, VERBATIM_PROMPT } from "@/lib/transcription/provider";
import { transcriptMetrics } from "@/lib/transcription/metrics";

describe("A2 transcription adapters", () => {
  for (const name of ["openai", "groq"]) {
    it(`uses ${name} multipart contract and preserves fillers`, async () => {
      const fetchFn = vi.fn(async () => new Response(JSON.stringify({ text: "Um, uh, I erm tried." }), {
        headers: { "x-request-id": "synthetic-request" },
      }));
      const provider = createTranscriptionProvider({ TRANSCRIPTION_PROVIDER: name, OPENAI_API_KEY: "test-only", GROQ_API_KEY: "test-only" }, fetchFn as typeof fetch);
      const result = await provider.transcribe({ audio: new Blob(["synthetic"], { type: "audio/webm" }), filename: "answer.webm" });
      expect(result.text).toBe("Um, uh, I erm tried.");
      const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
      expect(url).toContain(name === "openai" ? "api.openai.com" : "api.groq.com");
      const form = init.body as FormData;
      expect(form.get("model")).toBe(name === "openai" ? "gpt-transcribe" : "whisper-large-v3");
      expect(form.get("prompt")).toBe(VERBATIM_PROMPT);
      expect(form.get("response_format")).toBe("json");
      expect((init.headers as Record<string,string>)["Content-Type"]).toBeUndefined();
    });
  }
  it("defaults to Groq and fails closed on missing key/unknown provider", () => {
    expect(createTranscriptionProvider({ GROQ_API_KEY: "test-only" }).name).toBe("groq");
    expect(() => createTranscriptionProvider({})).toThrow("transcription_not_configured");
    expect(() => createTranscriptionProvider({ TRANSCRIPTION_PROVIDER: "other" })).toThrow("transcription_provider_unsupported");
  });
  it("does not leak provider error bodies or retry internally", async () => {
    const fetchFn = vi.fn(async () => new Response("private echoed audio text", { status: 429 }));
    const provider = createTranscriptionProvider({ TRANSCRIPTION_PROVIDER: "openai", OPENAI_API_KEY: "test-only" }, fetchFn as typeof fetch);
    await expect(provider.transcribe({ audio: new Blob(["x"], { type: "audio/webm" }), filename: "a.webm" })).rejects.toThrow("transcription_http_429");
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });
  it("rejects oversized/invalid input before network", async () => {
    const fetchFn = vi.fn();
    const provider = createTranscriptionProvider({ TRANSCRIPTION_PROVIDER: "openai", OPENAI_API_KEY: "test-only" }, fetchFn);
    await expect(provider.transcribe({ audio: new Blob([]), filename: "../x" })).rejects.toThrow("transcription_invalid_audio");
    expect(fetchFn).not.toHaveBeenCalled();
  });
});
describe("deterministic transcript metrics", () => {
  it("counts only whole filler tokens and includes pauses in duration", () => {
    const result = transcriptMetrics("Um, uh! ERM. umbrella hum uhh ermine don't", 60_000);
    expect(result.wordCount).toBe(8);
    expect(result.fillerCounts).toEqual({ um: 1, uh: 1, erm: 1 });
    expect(result.paceWordsPerMinute).toBe(8);
    expect(result.fillersPerMinute).toBe(3);
  });
  it("handles empty transcript and invalid durations explicitly", () => {
    expect(transcriptMetrics("", 1000).paceWordsPerMinute).toBe(0);
    for (const duration of [0, -1, NaN, Infinity]) expect(() => transcriptMetrics("um", duration)).toThrow();
  });
});

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { inspectAudio } from "@/lib/audio/probe";
const enabled = Boolean(process.env.AUDIO_FFPROBE_PATH && process.env.AUDIO_FFMPEG_PATH);
describe.skipIf(!enabled)("real media packet validation (synthetic, not browser evidence)", () => {
  it("validates a 24-minute unseekable WebM without duration metadata", async () => {
    const { stdout } = await promisify(execFile)(process.env.AUDIO_FFMPEG_PATH!, [
      "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono",
      "-t", "1440", "-c:a", "libopus", "-b:a", "24000", "-f", "webm", "pipe:1",
    ], { encoding: "buffer", timeout: 60000, maxBuffer: 25 * 1024 * 1024 });
    const result = await inspectAudio(new Blob([new Uint8Array(stdout)], { type: "audio/webm" }));
    expect(result.measuredMs).toBeGreaterThanOrEqual(1440000);
    expect(result.measuredMs).toBeLessThan(1440100);
    expect(result.digest).toMatch(/^[a-f0-9]{64}$/);
    expect(result.size).toBe(stdout.length);
  }, 90000);
  it("validates fragmented MP4 audio", async () => {
    const { stdout } = await promisify(execFile)(process.env.AUDIO_FFMPEG_PATH!, [
      "-v", "error", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=mono",
      "-t", "2", "-c:a", "aac", "-movflags", "frag_keyframe+empty_moov",
      "-f", "mp4", "pipe:1",
    ], { encoding: "buffer", timeout: 10000, maxBuffer: 1024 * 1024 });
    const result = await inspectAudio(new Blob([new Uint8Array(stdout)], { type: "audio/mp4" }));
    expect(result.measuredMs).toBeGreaterThanOrEqual(2000);
    expect(result.measuredMs).toBeLessThan(2100);
  }, 20000);
  it("rejects bytes that are not media", async () => {
    await expect(inspectAudio(new Blob(["not audio"]))).rejects.toThrow();
  });
});

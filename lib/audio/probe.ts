import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
/** Deployment must supply a trusted ffprobe executable. Never trusts browser duration. */
export async function probeAudio(blob: Blob): Promise<number> {
  const executable = process.env.AUDIO_FFPROBE_PATH;
  if (!executable) throw new Error("Audio validation is not configured");
  const dir = await mkdtemp(join(tmpdir(), "interview-audio-"));
  try {
    const file = join(dir, "capture");
    await writeFile(file, Buffer.from(await blob.arrayBuffer()));
    const { stdout } = await promisify(execFile)(executable, [
      "-v", "error", "-show_entries", "format=duration:stream=codec_type,duration",
      "-of", "json", file,
    ], { timeout: 15000, maxBuffer: 65536 });
    const result = JSON.parse(stdout);
    if (!Array.isArray(result.streams) || !result.streams.length ||
        result.streams.some((s: { codec_type?: string }) => s.codec_type !== "audio"))
      throw new Error("Audio-only media required");
    const duration = Number(result.format?.duration ?? result.streams[0].duration);
    if (!Number.isFinite(duration) || duration <= 0 || duration > 1441)
      throw new Error("Audio duration could not be validated");
    return Math.ceil(duration * 1000);
  } finally { await rm(dir, { recursive: true, force: true }); }
}

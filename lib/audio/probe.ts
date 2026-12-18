import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { resolveFfprobePath } from "./executable";
/** Packet scan supports MediaRecorder WebM without a finalized duration header.
 * Never accepts a client-supplied duration. Executable is deployment-owned.
 */
export function packetDuration(stdout: string): number {
  let first = Infinity, last = -Infinity, count = 0;
  for (const line of stdout.trim().split("\n")) {
    const fields = Object.fromEntries(line.split("|").map(part => part.split("=")));
    const pts = Number(fields.pts_time), duration = Number(fields.duration_time);
    if (!Number.isFinite(pts) || !Number.isFinite(duration) || duration <= 0)
      throw new Error("Audio packet timing unavailable");
    first = Math.min(first, pts); last = Math.max(last, pts + duration); count++;
  }
  const ms = Math.ceil((last - first) * 1000);
  if (!count || !Number.isSafeInteger(ms) || ms <= 0 || ms > 1442000)
    throw new Error("Audio duration could not be validated");
  return ms;
}
export async function inspectAudio(blob: Blob) {
  const executable = resolveFfprobePath();
  const dir = await mkdtemp(join(tmpdir(), "interview-audio-"));
  try {
    const bytes = Buffer.from(await blob.arrayBuffer());
    const file = join(dir, "capture");
    await writeFile(file, bytes);
    const run = promisify(execFile);
    const { stdout: streams } = await run(executable, [
      "-v", "error", "-protocol_whitelist", "file", "-show_entries", "stream=codec_type,codec_name,sample_rate", "-of", "json", file,
    ], { timeout: 30000, maxBuffer: 65536 });
    const result = JSON.parse(streams);
    if (!Array.isArray(result.streams) || result.streams.length !== 1 ||
        result.streams[0].codec_type !== "audio") throw new Error("Single audio stream required");
    const { stdout } = await run(executable, [
      "-v", "error", "-protocol_whitelist", "file", "-select_streams", "a:0", "-show_packets",
      "-show_entries", "packet=pts_time,duration_time", "-of", "compact=p=0:nk=0", file,
    ], { timeout: 30000, maxBuffer: 16 * 1024 * 1024 });
    let measuredMs: number;
    try { measuredMs = packetDuration(stdout); }
    catch (error) {
      // Older probe builds omit AAC packet durations in fragmented MP4.
      // Validate decoded sample timing instead of trusting a duration header.
      const sampleRate = Number(result.streams[0].sample_rate);
      if (result.streams[0].codec_name !== "aac" || !Number.isFinite(sampleRate) || sampleRate <= 0)
        throw error;
      const frames = await run(executable, [
        "-v", "error", "-protocol_whitelist", "file", "-select_streams", "a:0", "-show_frames",
        "-show_entries", "frame=pts_time,nb_samples", "-of", "json", file,
      ], { timeout: 30000, maxBuffer: 16 * 1024 * 1024 });
      const decoded = JSON.parse(frames.stdout) as { frames?: { pts_time?: string; nb_samples?: number }[] };
      if (!decoded.frames?.length) throw error;
      measuredMs = packetDuration(decoded.frames.map(frame => {
        if (!Number.isInteger(frame.nb_samples) || Number(frame.nb_samples) <= 0)
          throw new Error("Audio frame sample count unavailable");
        return "pts_time=" + frame.pts_time + "|duration_time=" + Number(frame.nb_samples) / sampleRate;
      }).join("\n"));
    }
    return { measuredMs, digest: createHash("sha256").update(bytes).digest("hex"), size: bytes.length };
  } finally { await rm(dir, { recursive: true, force: true }); }
}
export async function probeAudio(blob: Blob): Promise<number> {
  return (await inspectAudio(blob)).measuredMs;
}

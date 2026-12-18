import { isAbsolute, resolve } from "node:path";

/** Deployment-owned paths only. Never fall back to PATH or download at runtime. */
export function resolveFfprobePath(
  env: { AUDIO_FFPROBE_PATH?: string } = { AUDIO_FFPROBE_PATH: process.env.AUDIO_FFPROBE_PATH },
  platform: string = process.platform,
  arch: string = process.arch,
  cwd: string = process.cwd(),
): string {
  const configured = env.AUDIO_FFPROBE_PATH?.trim();
  if (configured) return isAbsolute(configured) ? configured : resolve(cwd, configured);
  if (platform !== "linux" || arch !== "x64")
    throw new Error("Configure AUDIO_FFPROBE_PATH for this platform");
  return resolve(cwd, "vendor/ffprobe/linux-x64/ffprobe");
}

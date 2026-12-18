import { afterEach, describe, expect, it, vi } from "vitest";
import { resolveFfprobePath } from "@/lib/audio/executable";
import { inspectAudio } from "@/lib/audio/probe";
afterEach(() => vi.unstubAllEnvs());
describe("deployment-owned ffprobe resolution", () => {
  it("defaults to the packaged Linux x64 binary", () => {
    expect(resolveFfprobePath({}, "linux", "x64", "/var/task")).toBe("/var/task/vendor/ffprobe/linux-x64/ffprobe");
  });
  it("resolves relative operator configuration under the runtime root", () => {
    expect(resolveFfprobePath({ AUDIO_FFPROBE_PATH: "vendor/ffprobe/linux-x64/ffprobe" }, "linux", "x64", "/var/task"))
      .toBe("/var/task/vendor/ffprobe/linux-x64/ffprobe");
  });
  it("preserves explicit absolute local paths", () => {
    expect(resolveFfprobePath({ AUDIO_FFPROBE_PATH: "/usr/bin/ffprobe" }, "darwin", "arm64", "/app")).toBe("/usr/bin/ffprobe");
  });
  it.each([["linux", "arm64"], ["darwin", "arm64"], ["win32", "x64"]])("fails closed on %s %s", (platform, arch) => {
    expect(() => resolveFfprobePath({}, platform, arch, "/app")).toThrow();
  });
  it("does not silently use PATH when the configured binary is missing", async () => {
    vi.stubEnv("AUDIO_FFPROBE_PATH", "/missing-matchatelier-ffprobe");
    await expect(inspectAudio(new Blob(["not media"]))).rejects.toThrow();
  });
});

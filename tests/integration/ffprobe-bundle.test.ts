import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
describe.skipIf(process.platform !== "linux" || process.arch !== "x64")("pinned LGPL ffprobe build asset", () => {
  it("matches the archive-verified manifest and executable license", () => {
    const bytes = readFileSync("vendor/ffprobe/linux-x64/ffprobe");
    const manifest = JSON.parse(readFileSync("vendor/ffprobe/linux-x64/manifest.json", "utf8"));
    expect(manifest.archiveSha256).toBe("ed541c21d5b93e18357e8b445e5f23e1e55981c6ad9ccc69ccde652acd523bbf");
    expect(manifest.bytes).toBe(bytes.length);
    expect(manifest.sha256).toBe(createHash("sha256").update(bytes).digest("hex"));
    expect(manifest.license).toBe("LGPL-3.0-or-later");
    const license = readFileSync("vendor/ffprobe/linux-x64/LICENSE.txt", "utf8").replace(/\s+/g, " ");
    expect(license).toContain("GNU Lesser General Public License");
    expect(license).toContain("version 3");
    expect(execFileSync("vendor/ffprobe/linux-x64/ffprobe", ["-version"], { encoding: "utf8" })).not.toMatch(/--enable-(gpl|nonfree|version3)(?:\s|$)/);
  });
});

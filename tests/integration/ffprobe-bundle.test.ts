import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
describe.skipIf(process.platform !== "linux" || process.arch !== "x64")("pinned ffprobe build asset", () => {
  it("matches the committed provenance rather than an arbitrary system executable", () => {
    const bytes = readFileSync("vendor/ffprobe/linux-x64/ffprobe");
    const hash = createHash("sha1").update(Buffer.from("blob " + bytes.length + "\0")).update(bytes).digest("hex");
    expect(bytes.length).toBe(78926144);
    expect(hash).toBe("43afca94e3c3cb395c2ed5d4f3a1a61b57561021");
    expect(readFileSync("vendor/ffprobe/linux-x64/LICENSE.txt", "utf8")).toContain("GNU General Public License");
  });
});

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const EXPECTED_GIT_BLOB = "43afca94e3c3cb395c2ed5d4f3a1a61b57561021";
export const EXPECTED_BYTES = 78926144;
export function verifyBinary(bytes) {
  const digest = createHash("sha1").update(Buffer.from("blob " + bytes.length + "\0")).update(bytes).digest("hex");
  if (bytes.length !== EXPECTED_BYTES || digest !== EXPECTED_GIT_BLOB)
    throw new Error("Pinned ffprobe binary mismatch");
}
export function verifyStaticElf(bytes) {
  if (bytes.length < 64 || bytes.readUInt32BE(0) !== 0x7f454c46 ||
      bytes[4] !== 2 || bytes[5] !== 1 || bytes.readUInt16LE(18) !== 62)
    throw new Error("Expected ELF64 little-endian x86-64");
  const offset = Number(bytes.readBigUInt64LE(32));
  const width = bytes.readUInt16LE(54), count = bytes.readUInt16LE(56);
  if (!Number.isSafeInteger(offset) || offset < 64 || width < 56 || !count ||
      offset + width * count > bytes.length)
    throw new Error("Invalid ELF program headers");
  for (let i = 0; i < count; i++) {
    const type = bytes.readUInt32LE(offset + i * width);
    if (type === 3 || type === 2) throw new Error("ffprobe must be statically linked");
  }
}
export function prepare() {
  if (process.platform !== "linux" || process.arch !== "x64") {
    if (process.env.VERCEL) throw new Error("Bundled ffprobe requires Linux x64");
    console.log("ffprobe bundle skipped: local platform needs AUDIO_FFPROBE_PATH");
    return;
  }
  const source = resolve("node_modules/@ffprobe-installer/linux-x64/ffprobe");
  const bytes = readFileSync(source);
  verifyBinary(bytes);
  // Inspect in Node: no binutils/readelf dependency on the Vercel build image.
  verifyStaticElf(bytes);
  const dir = resolve("vendor/ffprobe/linux-x64");
  mkdirSync(dir, { recursive: true });
  copyFileSync(source, resolve(dir, "ffprobe"));
  chmodSync(resolve(dir, "ffprobe"), 0o755);
  const version = execFileSync(resolve(dir, "ffprobe"), ["-version"], { encoding: "utf8", timeout: 10000 });
  const license = execFileSync(source, ["-L"], { encoding: "utf8", timeout: 10000, stdio: ["ignore", "pipe", "pipe"] });
  if (!version.includes("c2b3861") || !license.includes("GNU General Public License") || !license.includes("version 3"))
    throw new Error("Unexpected ffprobe version/license");
  writeFileSync(resolve(dir, "VERSION.txt"), version);
  writeFileSync(resolve(dir, "LICENSE.txt"), license);
  copyFileSync(resolve("docs/FFPROBE_THIRD_PARTY.md"), resolve(dir, "NOTICE.md"));
  writeFileSync(resolve(dir, "manifest.json"), JSON.stringify({
    package: "@ffprobe-installer/linux-x64", version: "5.2.0", bytes: bytes.length,
    gitBlob: EXPECTED_GIT_BLOB, sha256: createHash("sha256").update(bytes).digest("hex"),
    license: "GPL-3.0", platform: "linux", arch: "x64",
  }, null, 2) + "\n");
  console.log("Pinned static ffprobe prepared:", bytes.length, "bytes");
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) prepare();

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, readFileSync, writeFileSync, mkdtempSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

export const ARCHIVE_URL = "https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/autobuild-2026-12-18-12-47/ffmpeg-n8.1.4-43-gfc652537fd-linux64-lgpl-8.1.tar.xz";
export const ARCHIVE_SHA256 = "ed541c21d5b93e18357e8b445e5f23e1e55981c6ad9ccc69ccde652acd523bbf";
export const ROOT = "ffmpeg-n8.1.4-43-gfc652537fd-linux64-lgpl-8.1";
export function verifyArchive(bytes) {
  if (bytes.length !== 56533072 || createHash("sha256").update(bytes).digest("hex") !== ARCHIVE_SHA256)
    throw new Error("Pinned LGPL ffprobe archive mismatch");
}
export function verifyBinary(bytes) {
  verifyStaticElf(bytes);
  const manifest = JSON.parse(readFileSync(resolve("vendor/ffprobe/linux-x64/manifest.json"), "utf8"));
  if (manifest.archiveSha256 !== ARCHIVE_SHA256 || manifest.license !== "LGPL-2.1-or-later" ||
      manifest.bytes !== bytes.length || manifest.sha256 !== createHash("sha256").update(bytes).digest("hex"))
    throw new Error("Prepared ffprobe manifest mismatch");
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

export async function prepare() {
  if (process.platform !== "linux" || process.arch !== "x64") {
    if (process.env.VERCEL) throw new Error("Bundled ffprobe requires Linux x64");
    console.log("ffprobe bundle skipped: local platform needs AUDIO_FFPROBE_PATH");
    return;
  }
  const dir = resolve("vendor/ffprobe/linux-x64");
  const binary = resolve(dir, "ffprobe");
  if (existsSync(binary)) {
    verifyBinary(readFileSync(binary));
    console.log("Verified cached pinned LGPL ffprobe");
    return;
  }
  const temporary = mkdtempSync(join(tmpdir(), "ffprobe-build-"));
  try {
    const response = await fetch(ARCHIVE_URL, { signal: AbortSignal.timeout(120000) });
    if (!response.ok) throw new Error("Pinned ffprobe download failed: " + response.status);
    const bytes = Buffer.from(await response.arrayBuffer());
    verifyArchive(bytes);
    const archive = join(temporary, "build.tar.xz");
    writeFileSync(archive, bytes);
    // Extract only the hash-verified archive's specific executable; no arbitrary member paths.
    execFileSync("tar", ["-xJf", archive, "-C", temporary, ROOT + "/bin/ffprobe"], { timeout: 30000 });
    const source = join(temporary, ROOT, "bin/ffprobe");
    const executable = readFileSync(source);
    verifyStaticElf(executable);
    const version = execFileSync(source, ["-version"], { encoding: "utf8", timeout: 10000 });
    const license = execFileSync(source, ["-L"], { encoding: "utf8", timeout: 10000, stdio: ["ignore", "pipe", "pipe"] });
    if (!version.includes("fc652537fd") || /--enable-(gpl|nonfree|version3)(?:\\s|$)/.test(version) ||
        !license.includes("GNU Lesser General Public License") || !license.includes("version 2.1"))
      throw new Error("Unexpected ffprobe version/license/configuration");
    mkdirSync(dir, { recursive: true });
    copyFileSync(source, binary);
    chmodSync(binary, 0o755);
    writeFileSync(resolve(dir, "VERSION.txt"), version);
    writeFileSync(resolve(dir, "LICENSE.txt"), license);
    copyFileSync(resolve("docs/FFPROBE_THIRD_PARTY.md"), resolve(dir, "NOTICE.md"));
    writeFileSync(resolve(dir, "manifest.json"), JSON.stringify({
      archiveUrl: ARCHIVE_URL, archiveSha256: ARCHIVE_SHA256, bytes: executable.length,
      sha256: createHash("sha256").update(executable).digest("hex"),
      license: "LGPL-2.1-or-later", platform: "linux", arch: "x64",
    }, null, 2) + "\n");
    verifyBinary(readFileSync(binary));
    console.log("Pinned LGPL static ffprobe prepared:", executable.length, "bytes");
  } finally { rmSync(temporary, { recursive: true, force: true }); }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await prepare();

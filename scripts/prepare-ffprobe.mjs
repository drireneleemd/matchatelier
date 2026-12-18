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
  if (bytes.length < 64 || bytes.subarray(0, 4).toString('hex') !== '7f454c46' || bytes[4] !== 2 || bytes[5] !== 1 || bytes.readUInt16LE(18) !== 62) throw new Error('Expected Linux x86_64 ELF');
  const offset = Number(bytes.readBigUInt64LE(32)), size = bytes.readUInt16LE(54), count = bytes.readUInt16LE(56);
  if (size < 56 || !count || offset + size * count > bytes.length) throw new Error('Invalid ELF program headers');
  const segments = [];
  for (let i = 0; i < count; i++) {
    const at = offset + i * size;
    segments.push({ type: bytes.readUInt32LE(at), offset: Number(bytes.readBigUInt64LE(at + 8)), address: Number(bytes.readBigUInt64LE(at + 16)), length: Number(bytes.readBigUInt64LE(at + 32)) });
  }
  const dynamic = segments.find(s => s.type === 2);
  if (!dynamic) {
    if (segments.some(s => s.type === 3)) throw new Error('Unexpected ELF interpreter without dynamic segment');
    return [];
  }
  if (dynamic.offset + dynamic.length > bytes.length || dynamic.length % 16) throw new Error('Invalid ELF dynamic table');
  const needed = [];
  let strtab;
  for (let at = dynamic.offset; at < dynamic.offset + dynamic.length; at += 16) {
    const tag = bytes.readBigInt64LE(at), value = Number(bytes.readBigUInt64LE(at + 8));
    if (tag === 0n) break;
    if (tag === 1n) needed.push(value);
    if (tag === 5n) strtab = value;
    if (tag === 15n || tag === 29n) throw new Error('Unexpected ELF library search path');
  }
  const load = segments.find(s => s.type === 1 && strtab >= s.address && strtab < s.address + s.length);
  if (!load) throw new Error('Missing ELF string table');
  const start = load.offset + strtab - load.address;
  const dependencies = needed.map(n => {
    const at = start + n, end = bytes.indexOf(0, at);
    if (at >= bytes.length || end < at) throw new Error('Invalid ELF dependency');
    return bytes.subarray(at, end).toString('utf8');
  });
  // FFmpeg and codec libraries must be static; only base Linux runtime libraries are allowed.
  const allowed = new Set(['libmvec.so.1', 'libresolv.so.2', 'ld-linux-x86-64.so.2', 'libc.so.6', 'libm.so.6', 'libpthread.so.0', 'libdl.so.2', 'librt.so.1', 'libgcc_s.so.1', 'libstdc++.so.6']);
  if (dependencies.some(name => !allowed.has(name))) throw new Error('Unexpected shared dependencies: ' + dependencies.join(', '));
  console.log('ffprobe base-runtime dependencies: ' + dependencies.join(', '));
  return dependencies;
}

export function verifyConfiguration(version, license) {
  // configure defaults to static FFmpeg libraries; default flags need not appear
  // in -version. ELF DT_NEEDED inspection independently rejects shared codecs.
  if (/--(?:disable-static|enable-shared)(?:\s|$)/.test(version))
    throw new Error("Expected static FFmpeg libraries");
  const normalizedLicense = license.replace(/\s+/g, " ");
  if (!version.includes("fc652537fd") || /--enable-(gpl|nonfree|version3)(?:\s|$)/.test(version) ||
      !normalizedLicense.includes("GNU Lesser General Public License") || !normalizedLicense.includes("version 2.1"))
    throw new Error("Unexpected ffprobe version/license/configuration: " + JSON.stringify({ version, license }));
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
    const dependencies = verifyStaticElf(executable);
    const version = execFileSync(source, ["-version"], { encoding: "utf8", timeout: 10000 });
    const license = execFileSync(source, ["-L"], { encoding: "utf8", timeout: 10000, stdio: ["ignore", "pipe", "pipe"] });
    verifyConfiguration(version, license);
    mkdirSync(dir, { recursive: true });
    copyFileSync(source, binary);
    chmodSync(binary, 0o755);
    writeFileSync(resolve(dir, "VERSION.txt"), version);
    writeFileSync(resolve(dir, "LICENSE.txt"), license);
    copyFileSync(resolve("docs/FFPROBE_THIRD_PARTY.md"), resolve(dir, "NOTICE.md"));
    writeFileSync(resolve(dir, "manifest.json"), JSON.stringify({
      dependencies, archiveUrl: ARCHIVE_URL, archiveSha256: ARCHIVE_SHA256, bytes: executable.length,
      sha256: createHash("sha256").update(executable).digest("hex"),
      license: "LGPL-2.1-or-later", platform: "linux", arch: "x64",
    }, null, 2) + "\n");
    verifyBinary(readFileSync(binary));
    console.log("Pinned LGPL static ffprobe prepared:", executable.length, "bytes");
  } finally { rmSync(temporary, { recursive: true, force: true }); }
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await prepare();

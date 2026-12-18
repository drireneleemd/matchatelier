import { describe, expect, it } from "vitest";
import { verifyStaticElf, verifyConfiguration } from "../../scripts/prepare-ffprobe.mjs";
function elf(type = 1) {
  const b = Buffer.alloc(120);
  b.writeUInt32BE(0x7f454c46, 0); b[4] = 2; b[5] = 1;
  b.writeUInt16LE(62, 18); b.writeBigUInt64LE(64n, 32);
  b.writeUInt16LE(56, 54); b.writeUInt16LE(1, 56); b.writeUInt32LE(type, 64);
  return b;
}
function dynamicElf(dependency) {
  const b = Buffer.alloc(512);
  elf().copy(b); b.writeUInt16LE(2, 56);
  b.writeBigUInt64LE(0n, 72); b.writeBigUInt64LE(0n, 80); b.writeBigUInt64LE(512n, 96);
  b.writeUInt32LE(2, 120); b.writeBigUInt64LE(192n, 128); b.writeBigUInt64LE(48n, 152);
  b.writeBigInt64LE(1n, 192); b.writeBigUInt64LE(0n, 200);
  b.writeBigInt64LE(5n, 208); b.writeBigUInt64LE(256n, 216);
  b.write(dependency, 256);
  return b;
}
describe("build-time ELF and configuration inspection", () => {
  it("accepts static x64 and rejects malformed interpreter/dynamic segments", () => {
    expect(verifyStaticElf(elf())).toEqual([]);
    expect(() => verifyStaticElf(elf(3))).toThrow(/interpreter/);
    expect(() => verifyStaticElf(elf(2))).toThrow(/string table/);
  });
  it("allows base runtime linkage but rejects shared FFmpeg and codec dependencies", () => {
    expect(verifyStaticElf(dynamicElf("libc.so.6"))).toEqual(["libc.so.6"]);
    for (const name of ["libavcodec.so.62", "libopus.so.0", "unexpected.so"])
      expect(() => verifyStaticElf(dynamicElf(name))).toThrow(/Unexpected shared dependencies/);
  });
  it("rejects wrong architecture, truncation and invalid program table", () => {
    const arch = elf(); arch.writeUInt16LE(183, 18);
    expect(() => verifyStaticElf(arch)).toThrow();
    expect(() => verifyStaticElf(Buffer.alloc(4))).toThrow();
    const bad = elf(); bad.writeBigUInt64LE(9999n, 32);
    expect(() => verifyStaticElf(bad)).toThrow(/program headers/);
  });
  const license = "GNU Lesser General Public License version 3";
  const version = "ffprobe version fc652537fd\nconfiguration: --disable-debug";
  it("accepts default static configuration without redundant flags", () => {
    expect(() => verifyConfiguration(version, license)).not.toThrow();
    expect(() => verifyConfiguration(version + " --enable-version3 --disable-debug", license)).not.toThrow();
    expect(() => verifyConfiguration(version, "GNU Lesser General Public\nLicense version 3")).not.toThrow();
    expect(() => verifyConfiguration(version + " --enable-static --disable-shared", license)).not.toThrow();
  });
  it("rejects shared, nonstatic, GPL, nonfree and wrong provenance/license", () => {
    for (const flag of ["--enable-shared", "--disable-static", "--enable-gpl", "--enable-nonfree"])
      for (const suffix of ["", " --disable-debug", "\nconfiguration"])
        expect(() => verifyConfiguration(version + " " + flag + suffix, license)).toThrow();
    expect(() => verifyConfiguration("other build", license)).toThrow();
    expect(() => verifyConfiguration(version, "GNU General Public License")).toThrow();
  });
});

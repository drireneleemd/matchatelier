import { describe, expect, it } from "vitest";
import { verifyStaticElf } from "../../scripts/prepare-ffprobe.mjs";
function elf(type = 1) {
  const b = Buffer.alloc(120);
  b.writeUInt32BE(0x7f454c46, 0); b[4] = 2; b[5] = 1;
  b.writeUInt16LE(62, 18); b.writeBigUInt64LE(64n, 32);
  b.writeUInt16LE(56, 54); b.writeUInt16LE(1, 56); b.writeUInt32LE(type, 64);
  return b;
}
describe("build-time static ELF inspection without host utilities", () => {
  it("accepts static x64 and rejects dynamic interpreter/segment", () => {
    expect(() => verifyStaticElf(elf())).not.toThrow();
    expect(() => verifyStaticElf(elf(3))).toThrow(/statically linked/);
    expect(() => verifyStaticElf(elf(2))).toThrow(/statically linked/);
  });
  it("rejects wrong architecture, truncation and invalid program table", () => {
    const arch = elf(); arch.writeUInt16LE(183, 18);
    expect(() => verifyStaticElf(arch)).toThrow();
    expect(() => verifyStaticElf(Buffer.alloc(4))).toThrow();
    const bad = elf(); bad.writeBigUInt64LE(9999n, 32);
    expect(() => verifyStaticElf(bad)).toThrow(/program headers/);
  });
});

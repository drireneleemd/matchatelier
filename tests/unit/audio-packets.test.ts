import { describe, expect, it } from "vitest";
import { packetDuration } from "@/lib/audio/probe";
describe("authoritative packet duration", () => {
  it("does not require container duration metadata", () => {
    expect(packetDuration("pts_time=-0.007|duration_time=0.020\npts_time=0.013|duration_time=0.020")).toBe(40);
  });
  it.each(["", "pts_time=N/A|duration_time=0.02", "pts_time=0|duration_time=N/A", "pts_time=0|duration_time=0"])("fails closed for %s", input => {
    expect(() => packetDuration(input)).toThrow();
  });
  it("scans a complete synthetic 24-minute packet list", () => {
    const packets = Array.from({ length: 72000 }, (_, i) => `pts_time=${(i * 0.02).toFixed(3)}|duration_time=0.020`).join("\n");
    expect(packetDuration(packets)).toBe(1440000);
  });
  it("rejects excessive capture", () => {
    expect(() => packetDuration("pts_time=0|duration_time=1443")).toThrow();
  });
});

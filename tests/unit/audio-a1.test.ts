import { describe, it, expect, vi } from "vitest";
import { remainingMs, validateMedia, isExpired, AUDIO_MAX_BYTES, RECORDING_CONSENT_COPY, RECORDING_CONSENT_LABEL } from "@/lib/audio/contract";
import { deleteExpiredAudio, type RetentionStore } from "@/lib/audio/retention";
describe("A1 audio boundaries", () => {
  it("has only a cumulative 30 minute limit", () => {
    expect(remainingMs(0)).toBe(1800000);
    expect(remainingMs(1800000)).toBe(0);
    expect(remainingMs(2000000)).toBe(0);
    expect(remainingMs(1000000 + 400000)).toBe(400000);
  });
  it.each([-1, NaN, Infinity])("rejects invalid ledger %s", value => {
    expect(() => remainingMs(value)).toThrow();
  });
  it.each([0, -1, AUDIO_MAX_BYTES + 1, NaN, 1.2])("rejects audio size %s", value => {
    expect(() => validateMedia(value, "audio/webm")).toThrow();
  });
  it("only accepts supported MIME", () => {
    expect(() => validateMedia(100, "audio/webm;codecs=opus")).not.toThrow();
    expect(() => validateMedia(100, "audio/mp4")).not.toThrow();
    expect(() => validateMedia(100, "video/mp4")).toThrow();
    expect(() => validateMedia(100, "text/html")).toThrow();
  });
  it("denies expiry at boundary and invalid expiry", () => {
    expect(isExpired("2026-12-17T00:00:00Z", Date.parse("2026-12-17T00:00:00Z"))).toBe(true);
    expect(isExpired("bad")).toBe(true);
    expect(isExpired("2026-12-18T00:00:00Z", Date.parse("2026-12-17T00:00:00Z"))).toBe(false);
  });
  it("preserves director-approved consent and label verbatim", () => {
    expect(RECORDING_CONSENT_COPY).toBe("I understand this session records my voice. My recordings are stored privately, used to transcribe my answers and generate feedback, and raw audio is deleted after 7 days. I can replay or re-record each answer before submitting.");
    expect(RECORDING_CONSENT_LABEL).toBe("I agree to recording for this session.");
  });
});
describe("retention worker", () => {
  function store(): RetentionStore {
    return { expired: vi.fn().mockResolvedValue([{ id: "one", object_path: "owner/path" }]), remove: vi.fn().mockResolvedValue(undefined), markDeleted: vi.fn().mockResolvedValue(undefined), recordFailure: vi.fn().mockResolvedValue(undefined) };
  }
  it("deletes object before marking metadata", async () => {
    const s = store(); const order: string[] = [];
    s.remove = async () => { order.push("remove"); };
    s.markDeleted = async () => { order.push("mark"); };
    expect(await deleteExpiredAudio(s)).toEqual({ deleted: 1, failed: 0 });
    expect(order).toEqual(["remove", "mark"]);
  });
  it("does not mark failed storage deletion as deleted and retries next run", async () => {
    const s = store();
    s.remove = vi.fn().mockRejectedValueOnce(new Error("storage offline")).mockResolvedValue(undefined);
    expect(await deleteExpiredAudio(s)).toEqual({ deleted: 0, failed: 1 });
    expect(s.markDeleted).not.toHaveBeenCalled();
    expect(s.recordFailure).toHaveBeenCalledWith("one");
    expect(await deleteExpiredAudio(s)).toEqual({ deleted: 1, failed: 0 });
  });
  it("retries metadata failures safely after storage removal", async () => {
    const s = store();
    s.markDeleted = vi.fn().mockRejectedValueOnce(new Error("database offline")).mockResolvedValue(undefined);
    expect(await deleteExpiredAudio(s)).toEqual({ deleted: 0, failed: 1 });
    expect(await deleteExpiredAudio(s)).toEqual({ deleted: 1, failed: 0 });
  });
  it("propagates enumeration failures instead of reporting success", async () => {
    const s = store(); s.expired = vi.fn().mockRejectedValue(new Error("offline"));
    await expect(deleteExpiredAudio(s)).rejects.toThrow("offline");
  });
});

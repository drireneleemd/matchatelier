import { describe, expect, it, vi } from "vitest";
import { CaptureRecovery, type CaptureStore } from "@/lib/audio/capture-recovery";
import type { CaptureDraft } from "@/lib/audio/local-capture";
function fixture() {
 const rows = new Map<string, CaptureDraft>(); let held = false;
 const store: CaptureStore = {
  claim: async () => { if (held) throw new Error("Another tab"); held = true; return () => { held = false; }; },
  load: async session => [...rows.values()].filter(x => x.sessionId === session).map(x => ({ ...x, chunks: [...x.chunks] })),
  put: async x => { rows.set(x.attemptId, { ...x, chunks: [...x.chunks] }); },
  remove: async id => { rows.delete(id); }
 };
 const draft: CaptureDraft = { attemptId: "a", sessionId: "s", answerId: "q3", mime: "audio/webm", chunks: [], elapsedMs: 0, remainingMs: 1000, stopped: false, expiresAt: Date.now() + 60000 };
 return { rows, store, draft };
}
describe("recorder persistence/recovery behavior (injected storage)", () => {
 it("recovers committed chunks and original answer after instance reload", async () => {
  const { store, draft } = fixture(); const first = new CaptureRecovery("s", store);
  await first.begin(draft); await first.append(new Blob(["partial"]), 700); await first.close();
  const next = new CaptureRecovery("s", store); const stop = vi.fn(async () => {});
  const recovered = await next.recover(stop);
  expect(recovered.answerId).toBe("q3"); expect(await recovered.chunks[0].text()).toBe("partial");
  expect(next.remaining()).toBe(300); expect(stop).toHaveBeenCalledWith("a");
 });
 it("refuses recovery in a second tab before any server stop", async () => {
  const { store, draft } = fixture(); const first = new CaptureRecovery("s", store); await first.begin(draft);
  const second = new CaptureRecovery("s", store); const stop = vi.fn();
  await expect(second.recover(stop)).rejects.toThrow("Another tab"); expect(stop).not.toHaveBeenCalled();
  await first.close(); await second.recover(stop); expect(stop).toHaveBeenCalledOnce();
 });
 it("preserves final partial audio at zero cap through failed settlement and retry", async () => {
  const { store, draft, rows } = fixture(); const c = new CaptureRecovery("s", store);
  await c.begin(draft); await c.append(new Blob(["last"]), 1100); await c.stopped(1100);
  expect(c.remaining()).toBe(0);
  await expect(c.settle(async () => { throw new Error("offline"); })).rejects.toThrow("offline");
  expect(rows.get("a")!.chunks).toHaveLength(1); expect(c.remaining()).toBe(0);
  await c.settle(async () => ({ usedMs: 1440000 })); expect(rows.size).toBe(0);
 });
 it("serializes concurrent chunk writes and prevents replacement before settlement", async () => {
  const { store, draft, rows } = fixture(); const c = new CaptureRecovery("s", store); await c.begin(draft);
  await Promise.all([c.append(new Blob(["one"]), 100), c.append(new Blob(["two"]), 200)]);
  expect(rows.get("a")!.chunks).toHaveLength(2);
  await expect(c.assertClear()).rejects.toThrow("Recover and save");
  await expect(c.settle(async () => {})).rejects.toThrow("Stop and recover");
 });
 it("does not poison retry after an IndexedDB-equivalent write failure", async () => {
  const { store, draft } = fixture(); const original = store.put; let fail = true;
  store.put = async d => { if (fail) { fail = false; throw new Error("quota"); } await original(d); };
  const c = new CaptureRecovery("s", store); await expect(c.begin(draft)).rejects.toThrow("quota");
  await c.append(new Blob(["retained"]), 10); await c.stopped(10);
  expect((await store.load("s"))[0].chunks).toHaveLength(1);
 });
});

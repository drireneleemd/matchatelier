import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ ownedAttempt: vi.fn(), audioContext: vi.fn(), inspectAudio: vi.fn() }));
vi.mock("@/lib/audio/context", () => mocks);
vi.mock("@/lib/audio/probe", () => ({ inspectAudio: mocks.inspectAudio }));
import { GET } from "@/app/api/audio/[attemptId]/route";
import { POST } from "@/app/api/audio/route";
describe("private audio routes", () => {
  beforeEach(() => { vi.resetAllMocks(); });
  const request = () => new Request("https://example.test/api/audio/one");
  const params = { params: Promise.resolve({ attemptId: "one" }) };
  it("does not disclose foreign or nonexistent recordings", async () => {
    mocks.ownedAttempt.mockRejectedValue(new Error("not owner"));
    expect((await GET(request(), params)).status).toBe(404);
  });
  it("denies expired recordings without reading storage", async () => {
    const from = vi.fn();
    mocks.ownedAttempt.mockResolvedValue({ attempt: { status: "uploaded", expires_at: "2000-01-01" }, db: { storage: { from } } });
    expect((await GET(request(), params)).status).toBe(404);
    expect(from).not.toHaveBeenCalled();
  });
  it("proxies private bytes with no caching, no public URL", async () => {
    const download = vi.fn().mockResolvedValue({ data: new Blob(["synthetic"]), error: null });
    mocks.ownedAttempt.mockResolvedValue({ attempt: { status: "uploaded", expires_at: "2099-01-01", mime: "audio/webm", object_path: "owner/session/attempt" }, db: { storage: { from: () => ({ download }) } } });
    const r = await GET(request(), params);
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("private, no-store");
    expect(await r.text()).toBe("synthetic");
    expect(download).toHaveBeenCalledWith("owner/session/attempt");
  });
  it("rejects cross-origin capture before privileged access", async () => {
    const r = await POST(new Request("https://example.test/api/audio", { method: "POST", headers: { "content-type": "application/json", origin: "https://evil.test" }, body: JSON.stringify({ op: "begin" }) }));
    expect(r.status).toBe(400);
    expect(mocks.audioContext).not.toHaveBeenCalled();
  });
  it("retains A0 gate even through direct begin request", async () => {
    const r = await POST(new Request("https://example.test/api/audio", { method: "POST", headers: { "content-type": "application/json", origin: "https://example.test" }, body: JSON.stringify({ op: "begin" }) }));
    expect(r.status).toBe(400);
    expect(mocks.audioContext).not.toHaveBeenCalled();
  });
});

describe("verified-media settlement route (mock boundary, not DB proof)", () => {
  const request = () => new Request("https://example.test/api/audio", {
    method: "POST", headers: { "content-type": "application/json", origin: "https://example.test" },
    body: JSON.stringify({ op: "finalize", attemptId: "take", measuredMs: 999999, digest: "forged" }),
  });
  function context(status = "stopped") {
    const rpc = vi.fn().mockResolvedValue({ data: { usedMs: 5000, ended: false }, error: null });
    const download = vi.fn().mockResolvedValue({ data: new Blob(["media"]), error: null });
    mocks.ownedAttempt.mockResolvedValue({ userId: "owner", attempt: {
      id: "take", status, expires_at: "2099-01-01", mime: "audio/webm", object_path: "owner/session/take",
      duration_ms: 5000, media_sha256: "a".repeat(64),
    }, db: { rpc, storage: { from: () => ({ download }) } } });
    return { rpc, download };
  }
  beforeEach(() => vi.resetAllMocks());
  it("passes only server-inspected media timing and digest to settlement", async () => {
    const { rpc } = context();
    mocks.inspectAudio.mockResolvedValue({ measuredMs: 5000, digest: "a".repeat(64), size: 5 });
    expect((await POST(request())).status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("audio_finalize", {
      p_owner: "owner", p_attempt: "take", p_measured_ms: 5000, p_digest: "a".repeat(64),
    });
  });
  it("does not settle when inspection fails", async () => {
    const { rpc } = context();
    mocks.inspectAudio.mockRejectedValue(new Error("bad media"));
    expect((await POST(request())).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("idempotent retry uses persisted inspection and does not redownload", async () => {
    const { rpc, download } = context("uploaded");
    const result = await POST(request());
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({ usedMs: 5000, ended: false });
    expect(download).not.toHaveBeenCalled();
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});

describe("finalized upload receipt (response-loss retry)",()=>{
 it("does not mint a new token for a finalized attempt",async()=>{
  const from=vi.fn();
  mocks.ownedAttempt.mockResolvedValue({userId:"owner",attempt:{id:"a",status:"uploaded",expires_at:"2099-01-01",mime:"audio/webm"},db:{storage:{from}}});
  const r=await POST(new Request("https://example.test/api/audio",{method:"POST",headers:{"content-type":"application/json",origin:"https://example.test"},body:JSON.stringify({op:"upload",attemptId:"a",size:10})}));
  expect(r.status).toBe(200);expect(await r.json()).toEqual({finalized:true});expect(from).not.toHaveBeenCalled();
 });
});

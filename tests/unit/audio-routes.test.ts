import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ ownedAttempt: vi.fn(), audioContext: vi.fn() }));
vi.mock("@/lib/audio/context", () => mocks);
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

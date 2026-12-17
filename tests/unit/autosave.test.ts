import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AutosaveController,
  draftKey,
  parseDraft,
  type AutosaveResult,
} from "@/lib/autosave";

function fakeServer(initialBody = "", initialRevision = 0) {
  const server = { body: initialBody, revisionCount: initialRevision };
  const calls: { body: string; baseRevision: number }[] = [];
  const save = vi.fn(
    async (body: string, baseRevision: number): Promise<AutosaveResult> => {
      calls.push({ body, baseRevision });
      if (body === server.body) {
        return { ok: true, body, revisionCount: server.revisionCount };
      }
      if (baseRevision !== server.revisionCount) {
        return {
          ok: false,
          conflict: true,
          latestBody: server.body,
          revisionCount: server.revisionCount,
          message: "updated in another tab",
        };
      }
      server.body = body;
      server.revisionCount += 1;
      return { ok: true, body, revisionCount: server.revisionCount };
    },
  );
  return { server, calls, save };
}

describe("autosave debounce", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("saves once after 800ms idle, not per keystroke", async () => {
    const { save, calls, server } = fakeServer();
    const controller = new AutosaveController(save, {
      body: "",
      revisionCount: 0,
    });
    controller.edit("H");
    await vi.advanceTimersByTimeAsync(400);
    controller.edit("He");
    await vi.advanceTimersByTimeAsync(400);
    controller.edit("Hello");
    expect(controller.getState().status).toBe("dirty");
    await vi.advanceTimersByTimeAsync(799);
    expect(calls).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toEqual([{ body: "Hello", baseRevision: 0 }]);
    expect(server).toEqual({ body: "Hello", revisionCount: 1 });
    expect(controller.getState().status).toBe("saved");
    expect(controller.getState().baseRevision).toBe(1);
  });

  it("editing back to the saved body cancels the pending save", async () => {
    const { save, calls } = fakeServer("Hello", 1);
    const controller = new AutosaveController(save, {
      body: "Hello",
      revisionCount: 1,
    });
    controller.edit("Hello!");
    controller.edit("Hello");
    await vi.advanceTimersByTimeAsync(2000);
    expect(calls).toHaveLength(0);
    expect(controller.getState().status).toBe("saved");
  });

  it("flush saves immediately (blur / navigation / finish)", async () => {
    const { save, calls } = fakeServer();
    const controller = new AutosaveController(save, {
      body: "",
      revisionCount: 0,
    });
    controller.edit("Draft answer");
    await expect(controller.flush()).resolves.toBe(true);
    expect(calls).toHaveLength(1);
    // Second flush with no changes is a no-op.
    await expect(controller.flush()).resolves.toBe(true);
    expect(calls).toHaveLength(1);
  });

  it("edits during an in-flight save are saved right after", async () => {
    let release: (() => void) | null = null;
    const save = vi.fn((body: string, baseRevision: number) => {
      return new Promise<AutosaveResult>((resolve) => {
        release = () =>
          resolve({ ok: true, body, revisionCount: baseRevision + 1 });
      });
    });
    const controller = new AutosaveController(save, {
      body: "",
      revisionCount: 0,
    });
    controller.edit("first");
    const flushed = controller.flush();
    controller.edit("first, extended");
    release!();
    // Follow-up save starts immediately; release it too.
    await vi.advanceTimersByTimeAsync(0);
    release!();
    await expect(flushed).resolves.toBe(true);
    expect(save.mock.calls).toEqual([
      ["first", 0],
      ["first, extended", 1],
    ]);
    expect(controller.getState().status).toBe("saved");
  });
});

describe("autosave failure and retry", () => {
  it("surfaces failure, keeps local text, retry succeeds", async () => {
    const { server } = fakeServer();
    let attempts = 0;
    const save = vi.fn(async (body: string): Promise<AutosaveResult> => {
      attempts += 1;
      if (attempts === 1) return { ok: false, message: "Network error" };
      server.body = body;
      server.revisionCount += 1;
      return { ok: true, body, revisionCount: server.revisionCount };
    });
    const controller = new AutosaveController(save, {
      body: "",
      revisionCount: 0,
    });
    controller.edit("Keep me");
    await expect(controller.flush()).resolves.toBe(false);
    expect(controller.getState().status).toBe("failed");
    expect(controller.getState().error).toBe("Network error");
    expect(controller.getState().body).toBe("Keep me");

    await expect(controller.retry()).resolves.toBe(true);
    expect(controller.getState().status).toBe("saved");
    expect(server.body).toBe("Keep me");
  });

  it("a thrown save error becomes a retryable failure", async () => {
    const save = vi.fn(async (): Promise<AutosaveResult> => {
      throw new Error("boom");
    });
    const controller = new AutosaveController(save, {
      body: "",
      revisionCount: 0,
    });
    controller.edit("text");
    await expect(controller.flush()).resolves.toBe(false);
    expect(controller.getState().status).toBe("failed");
    expect(controller.getState().error).toMatch(/retry/i);
  });
});

describe("autosave conflict (stale tab)", () => {
  it("does not clobber a newer save; surfaces conflict until resolved", async () => {
    const { server, save, calls } = fakeServer("original", 1);
    const staleTab = new AutosaveController(save, {
      body: "original",
      revisionCount: 1,
    });
    // Another tab saves first.
    server.body = "newer from other tab";
    server.revisionCount = 2;

    staleTab.edit("stale edit");
    await expect(staleTab.flush()).resolves.toBe(false);
    expect(server.body).toBe("newer from other tab");
    expect(staleTab.getState().status).toBe("conflict");
    expect(staleTab.getState().conflict).toEqual({
      latestBody: "newer from other tab",
      revisionCount: 2,
    });

    // Further typing/flushes never autosave over the conflict.
    staleTab.edit("stale edit, more");
    await expect(staleTab.flush()).resolves.toBe(false);
    expect(calls).toHaveLength(1);
    expect(server.body).toBe("newer from other tab");
  });

  it("acceptServerVersion discards local text", async () => {
    const { server, save } = fakeServer("newer", 2);
    const controller = new AutosaveController(save, {
      body: "original",
      revisionCount: 1,
    });
    controller.edit("mine");
    await controller.flush();
    controller.acceptServerVersion();
    expect(controller.getState()).toMatchObject({
      status: "saved",
      body: "newer",
      baseRevision: 2,
      conflict: null,
    });
    expect(server.body).toBe("newer");
  });

  it("keepLocalVersion explicitly overwrites with the local text", async () => {
    const { server, save } = fakeServer("newer", 2);
    const controller = new AutosaveController(save, {
      body: "original",
      revisionCount: 1,
    });
    controller.edit("mine");
    await controller.flush();
    await expect(controller.keepLocalVersion()).resolves.toBe(true);
    expect(server).toEqual({ body: "mine", revisionCount: 3 });
    expect(controller.getState().status).toBe("saved");
    expect(controller.getState().baseRevision).toBe(3);
  });

  it("restored draft with a stale base becomes a conflict, not a save", async () => {
    const { server, save, calls } = fakeServer("server newer", 3);
    const controller = new AutosaveController(save, {
      body: "server newer",
      revisionCount: 3,
    });
    controller.restoreDraftConflict("unsaved draft from before refresh");
    expect(controller.getState().status).toBe("conflict");
    expect(controller.getState().body).toBe(
      "unsaved draft from before refresh",
    );
    await expect(controller.flush()).resolves.toBe(false);
    expect(calls).toHaveLength(0);
    expect(server.body).toBe("server newer");
  });
});

describe("local draft backup", () => {
  it("keys drafts per session and answer", () => {
    expect(draftKey("s1", "a1")).toBe("matchatelier:draft:s1:a1");
    expect(draftKey("s1", "a2")).not.toBe(draftKey("s1", "a1"));
  });

  it("parses valid drafts and rejects junk", () => {
    expect(
      parseDraft(JSON.stringify({ body: "x", baseRevision: 2, savedAt: 5 })),
    ).toEqual({ body: "x", baseRevision: 2, savedAt: 5 });
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft("not json")).toBeNull();
    expect(parseDraft(JSON.stringify({ body: 3 }))).toBeNull();
  });
});

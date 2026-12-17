import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  createClient: vi.fn(), createServiceClient: vi.fn(),
  evaluatePilotAccess: vi.fn(), ensurePilotGrant: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/supabase/service", () => ({ createServiceClient: mocks.createServiceClient }));
vi.mock("@/lib/auth/pilot-invites", async (original) => ({
  ...await original<typeof import("@/lib/auth/pilot-invites")>(),
  evaluatePilotAccess: mocks.evaluatePilotAccess,
}));
vi.mock("@/lib/auth/pilot-grant", async (original) => ({
  ...await original<typeof import("@/lib/auth/pilot-grant")>(),
  ensurePilotGrant: mocks.ensurePilotGrant,
}));
import { issuePilotGrant } from "@/app/auth/actions";
const user = { id: "authenticated-owner", email: "actual@example.test",
  email_confirmed_at: "2026-12-17T00:00:00Z" };
function auth(value: unknown, error: unknown = null) {
  mocks.createClient.mockResolvedValue({ auth: { getUser: vi.fn().mockResolvedValue({
    data: { user: value }, error,
  }) } });
}
beforeEach(() => {
  vi.resetAllMocks();
  auth(user);
  mocks.createServiceClient.mockReturnValue({});
  mocks.evaluatePilotAccess.mockResolvedValue({ allowed: true, via: "invite" });
  mocks.ensurePilotGrant.mockResolvedValue({ created: true });
});
describe("pilot grant action authorization boundary", () => {
  it("rejects an unauthenticated caller before creating a privileged client", async () => {
    auth(null);
    expect((await issuePilotGrant()).ok).toBe(false);
    expect(mocks.createServiceClient).not.toHaveBeenCalled();
  });
  it("fails closed on an auth verification error", async () => {
    auth(user, { message: "invalid JWT" });
    expect((await issuePilotGrant()).ok).toBe(false);
    expect(mocks.createServiceClient).not.toHaveBeenCalled();
  });
  it("rejects an unverified email", async () => {
    auth({ ...user, email_confirmed_at: null });
    expect((await issuePilotGrant()).ok).toBe(false);
    expect(mocks.createServiceClient).not.toHaveBeenCalled();
  });
  it("rejects missing email", async () => {
    auth({ ...user, email: null });
    expect((await issuePilotGrant()).ok).toBe(false);
    expect(mocks.createServiceClient).not.toHaveBeenCalled();
  });
  it("ignores forged identity arguments supplied at runtime", async () => {
    const forgedCall = issuePilotGrant as (...args: unknown[]) => ReturnType<typeof issuePilotGrant>;
    await forgedCall("victim-owner", "invited-victim@example.test");
    expect(mocks.evaluatePilotAccess).toHaveBeenCalledWith(expect.anything(),
      expect.objectContaining({ ownerId: user.id, email: user.email }));
    expect(mocks.ensurePilotGrant).toHaveBeenCalledWith(expect.anything(), user.id);
  });
  it("does not grant when the authenticated email is not invited", async () => {
    mocks.evaluatePilotAccess.mockResolvedValue({ allowed: false, reason: "not_invited" });
    expect(await issuePilotGrant()).toEqual({ ok: false, inviteOnly: true });
    expect(mocks.ensurePilotGrant).not.toHaveBeenCalled();
  });
  it("does not grant for revoked or other-owner invitations", async () => {
    for (const reason of ["revoked", "claimed_by_other"]) {
      mocks.evaluatePilotAccess.mockResolvedValue({ allowed: false, reason });
      expect((await issuePilotGrant()).ok).toBe(false);
    }
    expect(mocks.ensurePilotGrant).not.toHaveBeenCalled();
  });
  it("returns a controlled failure without privileged configuration", async () => {
    mocks.createServiceClient.mockReturnValue(null);
    expect((await issuePilotGrant()).ok).toBe(false);
    expect(mocks.ensurePilotGrant).not.toHaveBeenCalled();
  });
  it("returns idempotent issuance result", async () => {
    mocks.ensurePilotGrant.mockResolvedValue({ created: false });
    expect(await issuePilotGrant()).toEqual({ ok: true, created: false });
  });
});

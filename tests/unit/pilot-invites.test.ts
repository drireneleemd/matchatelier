import { describe, expect, it } from "vitest";
import {
  evaluatePilotAccess, InMemoryPilotInviteRepository,
  normalizeEmail, pilotOpenFromEnv,
} from "@/lib/auth/pilot-invites";

const setup = () => new InMemoryPilotInviteRepository();

describe("invite-only pilot gating", () => {
  it("invited email is allowed and claimed", async () => {
    const repo = setup(); repo.add("Tester@Example.com");
    const r = await evaluatePilotAccess(repo, {
      email: " tester@example.com ", ownerId: "u1", pilotOpen: false });
    expect(r).toEqual({ allowed: true, via: "invite" });
    expect(repo.rows[0].status).toBe("claimed");
    expect(repo.rows[0].claimed_by).toBe("u1");
  });
  it("claim is idempotent for the same user", async () => {
    const repo = setup(); repo.add("a@example.com");
    const args = { email: "a@example.com", ownerId: "u1", pilotOpen: false };
    expect((await evaluatePilotAccess(repo, args)).allowed).toBe(true);
    expect((await evaluatePilotAccess(repo, args)).allowed).toBe(true);
    expect(repo.rows).toHaveLength(1);
  });
  it("non-invited email is denied", async () => {
    const r = await evaluatePilotAccess(setup(), {
      email: "nope@example.com", ownerId: "u1", pilotOpen: false });
    expect(r).toEqual({ allowed: false, reason: "not_invited" });
  });
  it("revoked invite is denied", async () => {
    const repo = setup(); repo.add("a@example.com", "revoked");
    const r = await evaluatePilotAccess(repo, {
      email: "a@example.com", ownerId: "u1", pilotOpen: false });
    expect(r).toEqual({ allowed: false, reason: "revoked" });
  });
  it("invite claimed by another user is denied", async () => {
    const repo = setup(); repo.add("a@example.com", "claimed", "other");
    const r = await evaluatePilotAccess(repo, {
      email: "a@example.com", ownerId: "u1", pilotOpen: false });
    expect(r).toEqual({ allowed: false, reason: "claimed_by_other" });
  });
  it("PILOT_OPEN allows everyone, even without an invite/email", async () => {
    expect(await evaluatePilotAccess(setup(), {
      email: null, ownerId: "u1", pilotOpen: true }))
      .toEqual({ allowed: true, via: "open" });
  });
  it("missing email without PILOT_OPEN is denied", async () => {
    expect((await evaluatePilotAccess(setup(), {
      email: undefined, ownerId: "u1", pilotOpen: false })).allowed).toBe(false);
  });
  it("env parsing and email normalization", () => {
    expect(pilotOpenFromEnv("true")).toBe(true);
    expect(pilotOpenFromEnv(" TRUE ")).toBe(true);
    expect(pilotOpenFromEnv("false")).toBe(false);
    expect(pilotOpenFromEnv(undefined)).toBe(false);
    expect(normalizeEmail(" A@B.com ")).toBe("a@b.com");
  });
});

import { describe, expect, it } from "vitest";
import {
  EntitlementService,
  InMemoryEntitlementRepository,
  InsufficientAllowanceError,
  InvalidReservationTransitionError,
  resolveEntitlements,
  type Grant,
} from "@/lib/entitlements";

const NOW = new Date("2026-12-17T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;

function pilotGrant(ownerId = "user-1", overrides: Partial<Grant> = {}): Grant {
  return {
    id: "grant-pilot",
    ownerId,
    planId: "pilot_free",
    source: "pilot",
    status: "active",
    sessionAllowance: 1,
    features: {
      entire_features: true,
      summary_feedback: true,
      human_feedback: false,
    },
    startsAt: new Date(NOW.getTime() - DAY),
    expiresAt: null,
    createdAt: new Date(NOW.getTime() - DAY),
    ...overrides,
  };
}

function setup(grants: Grant[]) {
  const repo = new InMemoryEntitlementRepository(grants);
  return { repo, service: new EntitlementService(repo) };
}

describe("B04 entitlement resolver + usage ledger", () => {
  it("pilot grant: one full session, entire features, summary feedback", async () => {
    const { service } = setup([pilotGrant()]);
    const eff = await service.getEffective("user-1", NOW);
    expect(eff.totalAllowance).toBe(1);
    expect(eff.remaining).toBe(1);
    expect(eff.features.entireFeatures).toBe(true);
    expect(eff.features.summaryFeedback).toBe(true);

    const { reservation, created } = await service.reserveFullSession(
      "user-1",
      "session-1",
      { now: NOW },
    );
    expect(created).toBe(true);
    expect(reservation.grantId).toBe("grant-pilot");
    await service.settle("user-1", reservation.id, NOW);
    expect((await service.getEffective("user-1", NOW)).remaining).toBe(0);
  });

  it("second session is denied after the pilot session is used", async () => {
    const { service } = setup([pilotGrant()]);
    const first = await service.reserveFullSession("user-1", "s1", { now: NOW });
    await service.settle("user-1", first.reservation.id, NOW);
    await expect(
      service.reserveFullSession("user-1", "s2", { now: NOW }),
    ).rejects.toBeInstanceOf(InsufficientAllowanceError);
  });

  it("concurrent reserves cannot overspend the one-session allowance", async () => {
    const { service } = setup([pilotGrant()]);
    const results = await Promise.allSettled([
      service.reserveFullSession("user-1", "race-a", { now: NOW }),
      service.reserveFullSession("user-1", "race-b", { now: NOW }),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  });

  it("idempotent retry returns same reservation, consumes once", async () => {
    const { repo, service } = setup([pilotGrant()]);
    const a = await service.reserveFullSession("user-1", "retry-key", { now: NOW });
    const b = await service.reserveFullSession("user-1", "retry-key", { now: NOW });
    expect(b.created).toBe(false);
    expect(b.reservation.id).toBe(a.reservation.id);
    expect(await repo.listReservations("user-1")).toHaveLength(1);
    expect((await repo.listLedger("user-1")).filter(
      (e) => e.entryType === "reserve",
    )).toHaveLength(1);
    // Settle is idempotent too.
    await service.settle("user-1", a.reservation.id, NOW);
    const again = await service.settle("user-1", a.reservation.id, NOW);
    expect(again.status).toBe("settled");
    expect((await repo.listLedger("user-1")).filter(
      (e) => e.entryType === "settle",
    )).toHaveLength(1);
  });

  it("release on terminal failure restores allowance", async () => {
    const { repo, service } = setup([pilotGrant()]);
    const { reservation } = await service.reserveFullSession("user-1", "s1", {
      now: NOW,
    });
    expect((await service.getEffective("user-1", NOW)).remaining).toBe(0);
    await service.release("user-1", reservation.id, "provider_failure", NOW);
    expect((await service.getEffective("user-1", NOW)).remaining).toBe(1);
    // Ledger: reserve -1 then release +1 nets to zero.
    const ledger = await repo.listLedger("user-1");
    expect(ledger.map((e) => [e.entryType, e.quantity])).toEqual([
      ["reserve", -1],
      ["release", 1],
    ]);
    // A new attempt with a new key can use the restored allowance.
    const retry = await service.reserveFullSession("user-1", "s1-retry", {
      now: NOW,
    });
    expect(retry.created).toBe(true);
  });

  it("settled reservation cannot be released (no double restore)", async () => {
    const { service } = setup([pilotGrant()]);
    const { reservation } = await service.reserveFullSession("user-1", "s1", {
      now: NOW,
    });
    await service.settle("user-1", reservation.id, NOW);
    await expect(
      service.release("user-1", reservation.id, "late", NOW),
    ).rejects.toBeInstanceOf(InvalidReservationTransitionError);
  });

  it("overlapping grants: union of features, earliest-expiring bucket first", async () => {
    const soon = pilotGrant("user-1", {
      id: "grant-soon",
      planId: "basic",
      source: "payment",
      sessionAllowance: 1,
      features: { summary_feedback: true },
      expiresAt: new Date(NOW.getTime() + 7 * DAY),
    });
    const later = pilotGrant("user-1", {
      id: "grant-later",
      sessionAllowance: 2,
      expiresAt: new Date(NOW.getTime() + 90 * DAY),
    });
    const { service } = setup([later, soon]); // order must not matter
    const eff = await service.getEffective("user-1", NOW);
    expect(eff.totalAllowance).toBe(3);
    expect(eff.features.entireFeatures).toBe(true); // union from later
    expect(eff.features.summaryFeedback).toBe(true);
    expect(eff.buckets.map((b) => b.grantId)).toEqual([
      "grant-soon",
      "grant-later",
    ]);
    const first = await service.reserveFullSession("user-1", "s1", { now: NOW });
    expect(first.reservation.grantId).toBe("grant-soon");
    const second = await service.reserveFullSession("user-1", "s2", { now: NOW });
    expect(second.reservation.grantId).toBe("grant-later");
  });

  it("expired, future, and revoked grants are ignored", async () => {
    const expired = pilotGrant("user-1", {
      id: "grant-expired",
      expiresAt: new Date(NOW.getTime() - 1000),
    });
    const future = pilotGrant("user-1", {
      id: "grant-future",
      startsAt: new Date(NOW.getTime() + DAY),
    });
    const revoked = pilotGrant("user-1", {
      id: "grant-revoked",
      status: "revoked",
    });
    const eff = resolveEntitlements(
      "user-1",
      [expired, future, revoked],
      [],
      NOW,
    );
    expect(eff.totalAllowance).toBe(0);
    expect(eff.remaining).toBe(0);
    expect(eff.features.entireFeatures).toBe(false);
    const { service } = setup([expired]);
    await expect(
      service.reserveFullSession("user-1", "s1", { now: NOW }),
    ).rejects.toBeInstanceOf(InsufficientAllowanceError);
  });

  it("human feedback stays locked in MVP even if a grant enables it", async () => {
    const grant = pilotGrant("user-1", {
      features: {
        entire_features: true,
        summary_feedback: true,
        human_feedback: true, // snapshot says yes; MVP lock wins
      },
    });
    const { service } = setup([grant]);
    const eff = await service.getEffective("user-1", NOW);
    expect(eff.features.humanFeedback).toBe(false);
    expect(eff.features.humanFeedbackLocked).toBe(true);
  });

  it("other users' grants/reservations never leak into resolution", async () => {
    const { service } = setup([pilotGrant("user-1"), pilotGrant("user-2", {
      id: "grant-other",
    })]);
    await service.reserveFullSession("user-2", "s1", { now: NOW });
    const eff = await service.getEffective("user-1", NOW);
    expect(eff.totalAllowance).toBe(1);
    expect(eff.remaining).toBe(1);
  });
});

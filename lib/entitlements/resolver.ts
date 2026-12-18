import { HUMAN_FEEDBACK_LOCKED_IN_MVP } from "@/lib/pilot";
import type {
  EffectiveEntitlements,
  EntitlementBucket,
  Grant,
  UsageReservation,
} from "./types";

/**
 * Pure entitlement resolution (B04). No I/O: callers (server code) load
 * grants + reservations through a repository and pass them in. The SQL
 * functions in migration 20261217000003 mirror this logic atomically
 * in Postgres; keep the two in sync.
 *
 * Rules (PRD section 9.2, ADR-0002 amendments):
 * - Only active grants inside their window count
 *   (startsAt <= now < expiresAt; null expiry never expires).
 * - Features are the union across active grants.
 * - Human feedback is locked in the MVP and resolves false even if a
 *   grant snapshot says otherwise.
 * - Allowance buckets are consumed earliest-expiring first
 *   (never-expiring last), then earliest start, then creation order.
 * - Consumed = reservations reserved or settled; released restores.
 */

export function isGrantActiveAt(grant: Grant, now: Date): boolean {
  if (grant.status !== "active") return false;
  if (grant.startsAt.getTime() > now.getTime()) return false;
  if (grant.expiresAt !== null && grant.expiresAt.getTime() <= now.getTime()) {
    return false;
  }
  return true;
}

/** Earliest-expiring first; null expiry last; stable tie-breaks. */
export function compareBuckets(a: Grant, b: Grant): number {
  const ax = a.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY;
  const bx = b.expiresAt?.getTime() ?? Number.POSITIVE_INFINITY;
  if (ax !== bx) return ax - bx;
  if (a.startsAt.getTime() !== b.startsAt.getTime()) {
    return a.startsAt.getTime() - b.startsAt.getTime();
  }
  if (a.createdAt.getTime() !== b.createdAt.getTime()) {
    return a.createdAt.getTime() - b.createdAt.getTime();
  }
  return a.id.localeCompare(b.id);
}

export function resolveEntitlements(
  ownerId: string,
  grants: Grant[],
  reservations: UsageReservation[],
  now: Date,
): EffectiveEntitlements {
  const active = grants
    .filter((g) => g.ownerId === ownerId && isGrantActiveAt(g, now))
    .sort(compareBuckets);

  const consumedByGrant = new Map<string, number>();
  for (const r of reservations) {
    if (r.ownerId !== ownerId) continue;
    if (r.status === "released") continue;
    consumedByGrant.set(r.grantId, (consumedByGrant.get(r.grantId) ?? 0) + (r.status === "settled" ? r.settledCredits ?? r.reservedCredits ?? 6 : r.reservedCredits ?? 6));
  }

  const buckets: EntitlementBucket[] = active.map((g) => {
    const consumed = (consumedByGrant.get(g.id) ?? 0) / 6;
    return {
      grantId: g.id,
      planId: g.planId,
      source: g.source,
      expiresAt: g.expiresAt,
      allowance: g.sessionAllowance,
      consumed,
      remaining: Math.max(0, g.sessionAllowance - consumed),
    };
  });

  const union = (key: "entire_features" | "summary_feedback") =>
    active.some((g) => g.features[key] === true);

  return {
    ownerId,
    features: {
      entireFeatures: union("entire_features"),
      summaryFeedback: union("summary_feedback"),
      humanFeedback: HUMAN_FEEDBACK_LOCKED_IN_MVP
        ? false
        : active.some((g) => g.features.human_feedback === true),
      humanFeedbackLocked: HUMAN_FEEDBACK_LOCKED_IN_MVP,
    },
    totalAllowance: buckets.reduce((s, b) => s + b.allowance, 0),
    consumed: buckets.reduce((s, b) => s + b.consumed, 0),
    remaining: buckets.reduce((s, b) => s + b.remaining, 0),
    buckets,
  };
}

/** First bucket (earliest-expiring) with remaining allowance, if any. */
export function pickBucket(
  effective: EffectiveEntitlements,
): EntitlementBucket | null {
  return effective.buckets.find((b) => b.remaining > 0) ?? null;
}

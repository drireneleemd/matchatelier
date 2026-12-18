/**
 * B04 entitlement domain types. Mirror the B02 schema
 * (supabase/migrations/20261217000001_core_schema.sql):
 * plans, grants, usage_reservations, usage_ledger.
 *
 * Server-only: never import this module (or anything under
 * lib/entitlements) from client components. The client may display
 * entitlements, but only server code resolves or mutates them.
 */

export type GrantSource = "pilot" | "payment" | "admin";
export type GrantStatus = "active" | "exhausted" | "expired" | "revoked";
export type ReservationStatus = "reserved" | "settled" | "released";
export type LedgerEntryType = "reserve" | "settle" | "release" | "adjust";
export type UsageOperation = "full_session";

/** Feature snapshot stored on plans.features / grants.features (jsonb). */
export interface FeatureSnapshot {
  entire_features?: boolean;
  summary_feedback?: boolean;
  human_feedback?: boolean;
  [key: string]: unknown;
}

export interface Grant {
  id: string;
  ownerId: string;
  planId: string;
  source: GrantSource;
  status: GrantStatus;
  /** Full-session allowance granted by this bucket. */
  sessionAllowance: number;
  features: FeatureSnapshot;
  startsAt: Date;
  expiresAt: Date | null;
  createdAt: Date;
}

export interface UsageReservation {
  id: string;
  ownerId: string;
  grantId: string;
  sessionId: string | null;
  reservedCredits?: number;
  settledCredits?: number | null;
  operation: UsageOperation;
  status: ReservationStatus;
  idempotencyKey: string;
  createdAt: Date;
  settledAt: Date | null;
}

export interface UsageLedgerEntry {
  id: string;
  ownerId: string;
  grantId: string;
  reservationId: string | null;
  entryType: LedgerEntryType;
  /**
   * Signed quantity: reserve = -1 (held), settle = 0 (confirmation, no
   * extra consumption), release = +1 (restored), adjust = signed delta.
   * Remaining allowance = sessionAllowance + sum(quantities) per grant,
   * counting only entries whose reservation is not released twice —
   * transitions are guarded so each reservation contributes at most
   * one reserve and at most one release.
   */
  quantity: number;
  reason: string | null;
  createdAt: Date;
}

/** One grant bucket with its consumed/remaining allowance. */
export interface EntitlementBucket {
  grantId: string;
  planId: string;
  source: GrantSource;
  expiresAt: Date | null;
  allowance: number;
  /** Reservations in reserved or settled state (released excluded). */
  consumed: number;
  remaining: number;
}

export interface EffectiveFeatures {
  entireFeatures: boolean;
  summaryFeedback: boolean;
  /** Always false in the MVP: paid feature, locked (ADR-0002). */
  humanFeedback: boolean;
  humanFeedbackLocked: boolean;
}

export interface EffectiveEntitlements {
  ownerId: string;
  features: EffectiveFeatures;
  totalAllowance: number;
  consumed: number;
  remaining: number;
  /** Active buckets, earliest-expiring first (never-expiring last). */
  buckets: EntitlementBucket[];
}

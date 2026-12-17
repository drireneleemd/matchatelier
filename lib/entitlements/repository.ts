import type {
  Grant,
  UsageLedgerEntry,
  UsageOperation,
  UsageReservation,
} from "./types";

export interface ReserveInput {
  ownerId: string;
  operation: UsageOperation;
  /**
   * Caller-supplied key identifying the logical operation. Retrying
   * with the same key returns the existing reservation and never
   * consumes allowance twice. A genuinely new attempt (e.g. after a
   * release) must use a new key.
   */
  idempotencyKey: string;
  sessionId?: string | null;
  now: Date;
}

export interface ReserveOutcome {
  reservation: UsageReservation;
  /** False when an idempotent retry returned the existing reservation. */
  created: boolean;
}

/**
 * Persistence boundary for entitlements. Implementations must make
 * reserve/settle/release atomic per owner:
 * - In-memory (tests/dev): per-owner mutex + synchronous critical
 *   section (lib/entitlements/in-memory.ts).
 * - Supabase (production, once a project exists): RPCs
 *   reserve_full_session / settle_reservation / release_reservation
 *   from migration 20261217000003, called with the service role from
 *   server code only. RLS gives clients select-own and no writes, so
 *   users cannot self-grant or forge usage.
 */
export interface EntitlementRepository {
  listGrants(ownerId: string): Promise<Grant[]>;
  listReservations(ownerId: string): Promise<UsageReservation[]>;
  listLedger(ownerId: string): Promise<UsageLedgerEntry[]>;
  reserve(input: ReserveInput): Promise<ReserveOutcome>;
  settle(
    ownerId: string,
    reservationId: string,
    now: Date,
  ): Promise<UsageReservation>;
  release(
    ownerId: string,
    reservationId: string,
    now: Date,
    reason?: string,
  ): Promise<UsageReservation>;
}

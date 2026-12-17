import {
  IdempotencyConflictError,
  InsufficientAllowanceError,
  InvalidReservationTransitionError,
  ReservationNotFoundError,
} from "./errors";
import { pickBucket, resolveEntitlements } from "./resolver";
import type {
  EntitlementRepository,
  ReserveInput,
  ReserveOutcome,
} from "./repository";
import type {
  Grant,
  UsageLedgerEntry,
  UsageReservation,
} from "./types";

let seq = 0;
const nextId = (prefix: string) => `${prefix}-${++seq}`;

/**
 * In-memory repository for tests and local development before a
 * Supabase project exists. Atomicity: a per-owner promise-chain mutex
 * serializes reserve/settle/release, and each critical section is
 * synchronous (no await between check and insert), mirroring the
 * advisory-lock + row-lock behaviour of the SQL functions.
 */
export class InMemoryEntitlementRepository implements EntitlementRepository {
  private grants: Grant[] = [];
  private reservations: UsageReservation[] = [];
  private ledger: UsageLedgerEntry[] = [];
  private locks = new Map<string, Promise<unknown>>();

  constructor(seedGrants: Grant[] = []) {
    this.grants = [...seedGrants];
  }

  addGrant(grant: Grant): void {
    this.grants.push(grant);
  }

  private withOwnerLock<T>(ownerId: string, fn: () => T): Promise<T> {
    const prior = this.locks.get(ownerId) ?? Promise.resolve();
    const run = prior.then(fn, fn);
    this.locks.set(
      ownerId,
      run.then(
        () => undefined,
        () => undefined,
      ),
    );
    return run;
  }

  async listGrants(ownerId: string): Promise<Grant[]> {
    return this.grants.filter((g) => g.ownerId === ownerId);
  }

  async listReservations(ownerId: string): Promise<UsageReservation[]> {
    return this.reservations.filter((r) => r.ownerId === ownerId);
  }

  async listLedger(ownerId: string): Promise<UsageLedgerEntry[]> {
    return this.ledger.filter((e) => e.ownerId === ownerId);
  }

  async reserve(input: ReserveInput): Promise<ReserveOutcome> {
    return this.withOwnerLock(input.ownerId, () => {
      const existing = this.reservations.find(
        (r) =>
          r.ownerId === input.ownerId &&
          r.idempotencyKey === input.idempotencyKey,
      );
      if (existing) {
        const sessionId = input.sessionId ?? null;
        if (
          existing.operation !== input.operation ||
          (existing.sessionId !== null &&
            sessionId !== null &&
            existing.sessionId !== sessionId)
        ) {
          throw new IdempotencyConflictError(input.idempotencyKey);
        }
        return { reservation: existing, created: false };
      }

      const effective = resolveEntitlements(
        input.ownerId,
        this.grants,
        this.reservations,
        input.now,
      );
      const bucket = pickBucket(effective);
      if (!bucket) throw new InsufficientAllowanceError(input.ownerId);

      const reservation: UsageReservation = {
        id: nextId("res"),
        ownerId: input.ownerId,
        grantId: bucket.grantId,
        sessionId: input.sessionId ?? null,
        operation: input.operation,
        status: "reserved",
        idempotencyKey: input.idempotencyKey,
        createdAt: input.now,
        settledAt: null,
      };
      this.reservations.push(reservation);
      this.ledger.push({
        id: nextId("led"),
        ownerId: input.ownerId,
        grantId: bucket.grantId,
        reservationId: reservation.id,
        entryType: "reserve",
        quantity: -1,
        reason: null,
        createdAt: input.now,
      });
      return { reservation, created: true };
    });
  }

  private transition(
    ownerId: string,
    reservationId: string,
    to: "settled" | "released",
    now: Date,
    reason?: string,
  ): UsageReservation {
    const r = this.reservations.find(
      (x) => x.id === reservationId && x.ownerId === ownerId,
    );
    if (!r) throw new ReservationNotFoundError(reservationId);
    if (r.status === to) return r; // idempotent repeat
    if (r.status !== "reserved") {
      throw new InvalidReservationTransitionError(r.id, r.status, to);
    }
    r.status = to;
    if (to === "settled") r.settledAt = now;
    this.ledger.push({
      id: nextId("led"),
      ownerId,
      grantId: r.grantId,
      reservationId: r.id,
      entryType: to === "settled" ? "settle" : "release",
      quantity: to === "settled" ? 0 : 1,
      reason: reason ?? null,
      createdAt: now,
    });
    return r;
  }

  async settle(
    ownerId: string,
    reservationId: string,
    now: Date,
  ): Promise<UsageReservation> {
    return this.withOwnerLock(ownerId, () =>
      this.transition(ownerId, reservationId, "settled", now),
    );
  }

  async release(
    ownerId: string,
    reservationId: string,
    now: Date,
    reason?: string,
  ): Promise<UsageReservation> {
    return this.withOwnerLock(ownerId, () =>
      this.transition(ownerId, reservationId, "released", now, reason),
    );
  }
}

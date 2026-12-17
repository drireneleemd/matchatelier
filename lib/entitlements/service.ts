import { resolveEntitlements } from "./resolver";
import type { EntitlementRepository, ReserveOutcome } from "./repository";
import type { EffectiveEntitlements, UsageReservation } from "./types";

/**
 * Server-only entitlement service (B04). Call from route handlers /
 * server actions after authenticating the user; ownerId must come
 * from the verified session, never from client-supplied input.
 *
 * Flow for external (AI) work: reserveFullSession() before the call,
 * settle() on successful delivery, release() on terminal failure so
 * the user's allowance is restored (provider cost stays internal).
 */
export class EntitlementService {
  constructor(private readonly repo: EntitlementRepository) {}

  async getEffective(
    ownerId: string,
    now: Date = new Date(),
  ): Promise<EffectiveEntitlements> {
    const [grants, reservations] = await Promise.all([
      this.repo.listGrants(ownerId),
      this.repo.listReservations(ownerId),
    ]);
    return resolveEntitlements(ownerId, grants, reservations, now);
  }

  async listReservations(ownerId: string): Promise<UsageReservation[]> {
    return this.repo.listReservations(ownerId);
  }

  async reserveFullSession(
    ownerId: string,
    idempotencyKey: string,
    options: { sessionId?: string | null; now?: Date } = {},
  ): Promise<ReserveOutcome> {
    return this.repo.reserve({
      ownerId,
      operation: "full_session",
      idempotencyKey,
      sessionId: options.sessionId ?? null,
      now: options.now ?? new Date(),
    });
  }

  async settle(
    ownerId: string,
    reservationId: string,
    now: Date = new Date(),
  ): Promise<UsageReservation> {
    return this.repo.settle(ownerId, reservationId, now);
  }

  async release(
    ownerId: string,
    reservationId: string,
    reason?: string,
    now: Date = new Date(),
  ): Promise<UsageReservation> {
    return this.repo.release(ownerId, reservationId, now, reason);
  }
}

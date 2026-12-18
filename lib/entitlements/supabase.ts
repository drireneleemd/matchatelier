import type { SupabaseClient } from "@supabase/supabase-js";
import {
  IdempotencyConflictError,
  InsufficientAllowanceError,
  InvalidReservationTransitionError,
  ReservationNotFoundError,
} from "./errors";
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

/**
 * Supabase entitlement repository (B05 wiring of B04). MUST be given
 * the service-role client: reserve/settle/release are SECURITY
 * DEFINER RPCs (migration 20261217000003) executable by service_role
 * only, and grants/usage tables are select-own under RLS. Server
 * code only; ownerId comes from the verified auth session.
 */

type Row = Record<string, unknown>;

function toGrant(r: Row): Grant {
  return {
    id: String(r.id),
    ownerId: String(r.owner_id),
    planId: String(r.plan_id),
    source: r.source as Grant["source"],
    status: r.status as Grant["status"],
    sessionAllowance: Number(r.session_allowance),
    features: (r.features ?? {}) as Grant["features"],
    startsAt: new Date(String(r.starts_at)),
    expiresAt: r.expires_at ? new Date(String(r.expires_at)) : null,
    createdAt: new Date(String(r.created_at)),
  };
}

function toReservation(r: Row): UsageReservation {
  return {
    id: String(r.id),
    ownerId: String(r.owner_id),
    grantId: String(r.grant_id),
    sessionId: r.session_id ? String(r.session_id) : null,
    reservedCredits: Number(r.reserved_credits ?? 6),
    settledCredits: r.settled_credits == null ? null : Number(r.settled_credits),
    operation: r.operation as UsageReservation["operation"],
    status: r.status as UsageReservation["status"],
    idempotencyKey: String(r.idempotency_key),
    createdAt: new Date(String(r.created_at)),
    settledAt: r.settled_at ? new Date(String(r.settled_at)) : null,
  };
}

function toLedger(r: Row): UsageLedgerEntry {
  return {
    id: String(r.id),
    ownerId: String(r.owner_id),
    grantId: String(r.grant_id),
    reservationId: r.reservation_id ? String(r.reservation_id) : null,
    entryType: r.entry_type as UsageLedgerEntry["entryType"],
    quantity: Number(r.quantity),
    reason: r.reason ? String(r.reason) : null,
    createdAt: new Date(String(r.created_at)),
  };
}

function mapRpcError(message: string, input: ReserveInput | string): Error {
  if (message.includes("insufficient_allowance")) {
    return new InsufficientAllowanceError(
      typeof input === "string" ? input : input.ownerId,
    );
  }
  if (message.includes("idempotency_conflict")) {
    return new IdempotencyConflictError(
      typeof input === "string" ? input : input.idempotencyKey,
    );
  }
  if (message.includes("reservation_not_found")) {
    return new ReservationNotFoundError(String(input));
  }
  if (message.includes("invalid_reservation_transition")) {
    return new InvalidReservationTransitionError(String(input), "?", "?");
  }
  return new Error(message);
}

export class SupabaseEntitlementRepository implements EntitlementRepository {
  constructor(private readonly service: SupabaseClient) {}

  async listGrants(ownerId: string): Promise<Grant[]> {
    const { data, error } = await this.service
      .from("grants").select("*").eq("owner_id", ownerId);
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toGrant);
  }

  async listReservations(ownerId: string): Promise<UsageReservation[]> {
    const { data, error } = await this.service
      .from("usage_reservations").select("*").eq("owner_id", ownerId);
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toReservation);
  }

  async listLedger(ownerId: string): Promise<UsageLedgerEntry[]> {
    const { data, error } = await this.service
      .from("usage_ledger").select("*").eq("owner_id", ownerId);
    if (error) throw new Error(error.message);
    return (data as Row[]).map(toLedger);
  }

  async reserve(input: ReserveInput): Promise<ReserveOutcome> {
    const before = await this.listReservations(input.ownerId);
    const { data, error } = await this.service.rpc("reserve_full_session", {
      p_owner_id: input.ownerId,
      p_idempotency_key: input.idempotencyKey,
      p_session_id: input.sessionId ?? null,
    });
    if (error) throw mapRpcError(error.message, input);
    const reservation = toReservation(data as Row);
    return {
      reservation,
      created: !before.some((r) => r.id === reservation.id),
    };
  }

  async settle(
    ownerId: string,
    reservationId: string,
  ): Promise<UsageReservation> {
    const { data, error } = await this.service.rpc("settle_reservation", {
      p_owner_id: ownerId,
      p_reservation_id: reservationId,
    });
    if (error) throw mapRpcError(error.message, reservationId);
    return toReservation(data as Row);
  }

  async release(
    ownerId: string,
    reservationId: string,
    _now: Date,
    reason?: string,
  ): Promise<UsageReservation> {
    const { data, error } = await this.service.rpc("release_reservation", {
      p_owner_id: ownerId,
      p_reservation_id: reservationId,
      p_reason: reason ?? null,
    });
    if (error) throw mapRpcError(error.message, reservationId);
    return toReservation(data as Row);
  }
}

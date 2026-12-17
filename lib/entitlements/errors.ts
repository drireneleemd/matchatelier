export class InsufficientAllowanceError extends Error {
  readonly code = "insufficient_allowance";
  constructor(ownerId: string) {
    super(`No remaining full-session allowance for user ${ownerId}`);
    this.name = "InsufficientAllowanceError";
  }
}

export class IdempotencyConflictError extends Error {
  readonly code = "idempotency_conflict";
  constructor(key: string) {
    super(`Idempotency key ${key} was already used for a different operation`);
    this.name = "IdempotencyConflictError";
  }
}

export class ReservationNotFoundError extends Error {
  readonly code = "reservation_not_found";
  constructor(id: string) {
    super(`Reservation ${id} not found for this owner`);
    this.name = "ReservationNotFoundError";
  }
}

export class InvalidReservationTransitionError extends Error {
  readonly code = "invalid_reservation_transition";
  constructor(id: string, from: string, to: string) {
    super(`Reservation ${id} cannot move from ${from} to ${to}`);
    this.name = "InvalidReservationTransitionError";
  }
}

# Entitlements (B04)

Server-only module `lib/entitlements/`. The client may display
entitlements but never resolves or mutates them; `ownerId` always
comes from the verified server session, never client input.

## Model

- **Grants** are allowance buckets (pilot / payment / admin) with a
  feature snapshot, window (`starts_at`/`expires_at`), and
  `session_allowance`. Pilot grant: 1 full session, entire features
  incl. summary feedback, human feedback locked (ADR-0002).
- **Resolution** (`resolver.ts`, pure): active in-window grants only;
  features are the union; human feedback resolves `false` in the MVP
  even if a snapshot enables it; buckets ordered earliest-expiring
  first (never-expiring last).
- **Usage**: `reserveFullSession` before external (AI) work,
  `settle` on successful delivery, `release` on terminal failure
  (allowance restored; provider cost stays internal). Consumed =
  reserved + settled reservations; released restores.
- **Idempotency**: same `(owner, idempotencyKey)` returns the
  existing reservation and never consumes twice. A new attempt after
  release uses a new key. Settle/release repeats are no-ops;
  settle-after-release and release-after-settle are errors.
- **Ledger** (append-only): reserve `-1`, settle `0`, release `+1`,
  adjust signed. Remaining = allowance + sum(quantities) per grant.

## Atomicity

- `EntitlementRepository` is the persistence boundary.
  `InMemoryEntitlementRepository` (tests/dev) serializes per owner
  with a mutex and synchronous critical sections.
- Production (once a Supabase project exists): RPCs
  `reserve_full_session` / `settle_reservation` /
  `release_reservation` in
  `supabase/migrations/20261217000003_entitlement_functions.sql`
  (**unapplied** — no live DB yet). Per-owner advisory transaction
  lock + `FOR UPDATE` grant rows + unique idempotency key;
  `SECURITY DEFINER`, executable by `service_role` only. RLS keeps
  clients select-own with no writes, so users cannot self-grant.
- The SQL mirrors `resolver.ts`; keep both in sync (ADR-0004).

## Tests

`tests/unit/entitlements.test.ts` (10 tests): pilot one-session
limit, second session denied, concurrent-reserve race, idempotent
retry/settle, release restores, settled-cannot-release, overlapping
grants union + earliest-expiry-first, expired/future/revoked
ignored, human feedback locked, cross-user isolation.

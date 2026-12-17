# ADR-0004: Entitlement resolver and atomic usage ledger (B04)

Status: accepted 2026-12-17 (implementation; no new product scope).

- Pure resolver (`lib/entitlements/resolver.ts`) is the single
  definition of effective features/allowance: active in-window
  grants, feature union, earliest-expiring bucket first, human
  feedback forced locked in the MVP.
- Persistence behind `EntitlementRepository`. In-memory impl for
  tests/dev; Supabase RPCs (migration 20261217000003, unapplied)
  for production, mirroring the resolver under a per-owner advisory
  lock. Any rule change updates both plus tests.
- Ledger quantities: reserve -1, settle 0, release +1, adjust
  signed. Reservations are the consumption source of truth; the
  ledger is the audit trail.
- Idempotency keys identify logical operations; retries never
  double-consume, new attempts use new keys.

# ADR-0003: B02 schema and owner-policy model

Date: 2026-12-17. Status: accepted for MVP.

- Versioned SQL migrations under `supabase/migrations/`; no live DB until
  CEO/PM creates the Supabase project (separate preview/production).
- Core MVP tables only; later-phase tables arrive with their tasks.
- Denormalized `owner_id` on every private table + composite FKs
  `(parent_id, owner_id)` for integrity; RLS `auth.uid()` pinning on all
  client writes.
- Server-managed tables (jobs, reports, grants, usage, audit) are
  select-own for clients; writes via service role with server-side
  ownership checks (B04 entitlement resolver is the only grant writer).
- Pilot entitlement is a grant row (allowance 1, entire-features snapshot),
  not a special-case flag, so paid passes reuse the same machinery.

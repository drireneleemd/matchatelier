# Build state

Updated: 2026-12-17 (B04 done, local).

- Current milestone: M0 done; B01 app shell, B02 schema, B04
  entitlement resolver complete. Next: B03 auth/onboarding (needs
  Supabase project or local Supabase CLI).
- B04 verified locally 2026-12-17: lint, typecheck, test:unit 34/34
  (10 new entitlement tests), build, verify:checkpoint all pass.
  lib/entitlements/ = pure resolver + repository interface +
  in-memory impl + server-only service; pilot = 1 full session,
  entire features, human feedback locked; reserve/settle/release
  with idempotency and append-only ledger. SQL RPCs in migration
  20261217000003, UNAPPLIED (no live DB). See docs/ENTITLEMENTS.md,
  ADR-0004.
- B02: 17 tables, RLS on all, owner_id + composite FKs,
  server-managed tables select-own only; migrations not applied.
- CEO decision 2026-12-17 14:43 ET: full session = 8 questions;
  human feedback stays locked incl. pilot testers (ADR-0002
  Amendment B). Seed bank verified: 8 generic questions.
- Blockers: Supabase project creation (CEO/PM: account, preview vs
  production projects, region) before B03 / applying migrations;
  GitHub remote/domain/hosting still CEO/PM.

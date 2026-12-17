# Schema (B02)

Versioned SQL in `supabase/migrations/`, seed in `supabase/seed.sql`.
No live database is connected yet; creating the Supabase project is a
CEO/PM action. Apply later with `supabase db reset` (local) or the
Supabase migration flow (preview/production, separate projects/secrets).

## Tables (core MVP only)

| Table | Purpose | Client access (RLS) |
|---|---|---|
| profiles | auth user profile, feedback language | own CRUD (id = auth.uid()) |
| question_versions | generic question bank, versioned | authenticated read (active) |
| plans | pilot_free / basic / advanced feature snapshots | authenticated read (active) |
| sessions | one interview session | own CRUD |
| answers | per-question answer slot in a session | own CRUD |
| answer_revisions | immutable answer history | own select/insert |
| jobs / job_attempts | durable AI processing + provenance | own select (server writes) |
| reports | summary/comprehensive feedback per session version | own select (server writes) |
| answer_feedback | per-answer feedback + suggested sentence | own select (server writes) |
| stories / story_revisions | Story workspace + immutable history | own CRUD / select+insert |
| grants | entitlement grants (pilot/payment/admin) | own select (server writes) |
| usage_reservations | atomic allowance reservation (B04) | own select (server writes) |
| usage_ledger | append-only reserve/settle/release/adjust | own select (server writes) |
| consents | terms/AI/recording/marketing/peer consent records | own select/insert |
| audit_events | audited admin/system actions | own select (server writes) |

Deliberately absent (later tasks, no speculative tables): media/audio
(B16), chat (B12), campaigns/invitation codes (deferred event marketing),
billing/webhook tables (B19), notifications (B22), peer matching,
ERAS documents.

## Owner scoping

- Every private table has `owner_id`; child tables reference parents via
  composite FKs `(parent_id, owner_id)`, so a row cannot point at another
  user's parent even if a client forges ids.
- RLS enabled on all tables. `WITH CHECK (owner_id = auth.uid())` pins
  ownership on writes; client-supplied owner ids are never trusted.
- Server-managed tables have no client write policies: users cannot
  self-grant paid access, forge reports, or edit the usage ledger.
  Service-role server code bypasses RLS and must still check ownership.
- Shared content is read-only for authenticated users; admin writes go
  through server/service role (B14).

## Pilot grant

CEO decision 2026-12-17 12:20 ET: one full session, entire features.
Seeded plan `pilot_free` carries
`{session_allowance:1, entire_features:true, summary_feedback:true,
human_feedback:false}`; at signup (B03/B04) the server issues a grant
`source='pilot', session_allowance=1` with that feature snapshot.
Human feedback remains paid/locked in the MVP.

## Fixtures and tests

- `supabase/seed.sql`: plans + 8 generic questions only. No user data.
- `tests/fixtures/synthetic-users.json`: fake users for local/preview.
- `tests/unit/schema-policies.test.ts`: static assertions (tables, RLS,
  policy matrix, composite FKs, pilot seed) — runs without a DB.
- `tests/integration/schema.integration.test.ts`: documents the local
  Supabase cross-user isolation run for B03 (`supabase start`,
  `supabase db reset`, synthetic-user JWTs). Never against production.

## Entitlement functions (B04, unapplied)

Migration `20261217000003_entitlement_functions.sql` adds
`reserve_full_session` / `settle_reservation` / `release_reservation`
RPCs (service-role only, per-owner advisory lock, idempotency-key
backed) mirroring `lib/entitlements/`. See docs/ENTITLEMENTS.md and
ADR-0004. Not applied to any DB yet.

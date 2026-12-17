# Handoff

Updated: 2026-12-17 (B04 done, local).

- Branch: main (local only; no remote configured yet).
- Last verified commit: see `git log -1` (B04 commit, after verification).
- Done: B00 foundation, B01 app shell, B02 schema, B04 entitlement
  resolver + atomic usage ledger (pure logic, in-memory repo, SQL
  RPC migration unapplied). Pilot grant: 1 full session, entire
  features, human feedback locked; second session denied;
  idempotent retries; release restores allowance.
- Partial/none: migrations not applied anywhere (no Supabase
  project, no local Postgres); no auth, AI, payments, deployment,
  or push. Live cross-user isolation test stubbed for B03.
- CEO decision 2026-12-17 14:43 ET: full session = 8 questions;
  human feedback stays locked incl. pilot testers.
- Open CEO questions: domain purchase; GitHub/Vercel account split;
  Supabase account/project.
- Exact next action: B03 auth verification/recovery + onboarding
  once Supabase project exists (or local Supabase CLI); then wire
  EntitlementService to the SQL RPCs via a Supabase repository impl
  and issue the pilot grant at signup.
- Restart procedure: read AGENTS.md, docs/BUILD_STATE.md,
  docs/TASKS.yaml, this file; run `git status`;
  run `npm ci && npm run verify:checkpoint`.

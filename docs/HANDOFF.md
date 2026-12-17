# Handoff

Updated: 2026-12-17 (B03 done, local).

- Branch: main. Remote: github.com/drireneleemd/matchatelier
  (private; B00–B04 pushed via web upload, CI green; connector
  push is 403 write-blocked, use web-upload route for pushes).
- Done: B00 foundation, B01 shell, B02 schema/RLS, B04
  entitlements, B03 auth/onboarding (code complete, locally
  verified 45/45 tests + no-env build/runtime; NOT yet verified
  against live Supabase — needs PM config in docs/AUTH.md).
- Partial: migrations/seed application + Supabase auth URL config
  + Vercel env vars are PM actions in flight. Pilot grant needs
  seeded `pilot_free` plan + SUPABASE_SERVICE_ROLE_KEY.
- Exact next action: PM configures per docs/AUTH.md, smoke-tests
  signup→verify→onboarding→grant; then B05 question seed contract
  + session CRUD (one full pilot session, 8 questions), wiring
  EntitlementService to SQL RPCs.
- Restart procedure: read AGENTS.md, docs/BUILD_STATE.md,
  docs/TASKS.yaml, this file; run `git status`;
  run `npm ci && npm run verify:checkpoint`.

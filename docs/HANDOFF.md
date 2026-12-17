# Current handoff — authorization patch

Branch: engineering/pilot-auth-story-20261217. Base: d02890355d40afa6a0af1e3dc84f7d673f795ddf.
Connector branch creation succeeded; engineering uses a separate branch, never main.
Patch removes client-controlled owner/email from pilot grant action; verifies getUser and email confirmation before privileged writes. Added tests/unit/pilot-grant-action.test.ts (9 cases). Tests not yet run here. PM: npm ci; lint; typecheck; test:unit; build; verify:checkpoint. No migration for auth patch. Next: one-story pilot implementation + decision/docs reconciliation.

## Historical handoff (superseded where conflicting)

# Handoff

Updated: 2026-12-17 (B06 done, local).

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
- Exact next action: PM configures per docs/AUTH.md (now incl.
  migration 20261217000005), smoke-tests
  signup→verify→onboarding→grant→start session→save answers→
  finish/abandon; then B06 answer autosave/revisioning.
- Restart procedure: read AGENTS.md, docs/BUILD_STATE.md,
  docs/TASKS.yaml, this file; run `git status`;
  run `npm ci && npm run verify:checkpoint`.

- UI fix 2026-12-17 (CEO feedback): removed all milestone/internal
  labels from user-facing UI (no M2/M3, "Coming in...", "Locked in
  MVP"); workspace pages use neutral copy ("Your practice sessions
  will appear here."); landing/footer/metadata make no bilingual
  claim (bilingual illustrated later via mockup UI); header has
  Sign in + Get started, no language selector; feedback language
  lives in onboarding + new protected /settings account page
  (display name + feedback language, saved to profiles via RLS).
  Verified: lint, typecheck, test:unit 47/47, build, checkpoint.

- Mockup alignment 2026-12-17: UI now matches CEO ChatGPT mockups
  (navy/teal, sidebar app shell, /dashboard, feedback layout
  skeleton with honest empty states; brand MatchAtelier). Routes
  moved into app/(public) and app/(app) groups; URLs unchanged
  except new /dashboard. Next unchanged: PM Supabase config +
  smoke test, then B05.

- B05 done 2026-12-17 (local): question seed/version contract
  (lib/sessions/questions.ts pins the 8 generic slugs in order;
  seed.sql order test-pinned; active version ids snapshotted into
  answers at create) + session lifecycle service (create reserves
  B04 allowance, finish/submit settles, abandon releases and
  restores pilot; idempotent create per key + resume-active;
  valid-state enforcement; owner-scoped everywhere). Supabase
  wiring: RLS user client for sessions/answers/revisions,
  service-role RPC repository for entitlements
  (lib/entitlements/supabase.ts). Migration 20261217000005 adds
  'abandoned' status + sessions.idempotency_key unique index —
  PM must apply it with 000001–000004 + seed. UI: /practice real
  pilot states (available/in-progress resume/used upgrade block/
  no-grant), /practice/[sessionId] 8 questions with explicit
  save-per-answer (autosave is B06) + progress + finish/abandon,
  dashboard Interview Practice + Recent Sessions read real
  sessions, honest unconfigured state preserved. Verified: lint,
  typecheck, test:unit 67/67 (14 new session tests + dashboard),
  no-env build (15 routes), verify:checkpoint, runtime landing
  200 + /practice,/practice/[id],/dashboard 307 to login when
  unconfigured. NOT yet verified against live Supabase.

- B06 done 2026-12-17 (local): autosave (800ms debounce, status
  indicator, flush on blur/hide/finish/abandon, retry, localStorage
  draft refresh recovery) + conflict-safe revisions (baseRevision
  check, AnswerConflictError, Use-saved/Keep-mine UI, no duplicate
  revision for unchanged body, idempotent lost-response retry).
  Explicit Save kept as fallback incl. no-JS. Finish still 8/8,
  abandon restores pilot. Verified: lint, typecheck, test:unit
  84/84, no-env build, verify:checkpoint, runtime smoke. Next:
  PM Supabase config + live smoke test (incl. two-tab conflict),
  then B07 job/provider adapter (AI provider decision needed).

- B07+B08 done 2026-12-17 (local): vendor-neutral AI feedback
  (ADR-0005 OpenAI first gpt-5.4-mini, swap-able; docs/AI.md).
  Job/report service, idempotent generation, retry, monthly cap
  $25 default, Settings language, guardrails. PM next: apply
  migrations 000001–000005 + seed, Supabase auth URLs, Vercel env
  incl. OPENAI_API_KEY (secure entry) + optional AI_* vars, then
  live smoke: signup→onboarding→session→finish→feedback ready
  (en + zh-Hant), retry path, cap message. Then B09.

- Pilot gating 2026-12-17: public header/footer stripped of app
  tabs; pilot grant invite-only via pilot_invites (migration
  000006 — PM apply with the rest) + PILOT_OPEN env (default
  false). CEO adds selected survey emails per docs/PILOT.md
  (survey caps at 10). Non-invited = account + invite-only state.

- Landing pilot card removed 2026-12-17 (CEO): no pilot offer /
  create-free-account card on landing (invite-only via survey).

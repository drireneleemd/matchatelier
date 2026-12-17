# Current engineering checkpoint — 2026-12-17

Roles: Irene directs/CEO; Sunny manages/PM, integrates and deploys; ChatGPT engineers and writes code.
Authorization patch: issuePilotGrant accepts no identity arguments; authenticated verified identity is read with getUser before any service-role work. Nine action-boundary regression tests added. Tests NOT executed in this environment at this checkpoint; PM/CI verification required. No production migration/deployment performed. Story pilot task follows on this branch.

## Prior build history (historical verification, not this patch)

# Build state

Updated: 2026-12-17 (B07+B08 done, local).

- Current milestone: M1 in progress. B00–B08 done (local; needs live Supabase env + migrations
  000001–000005 applied by PM; see docs/AUTH.md; real AI needs
  OPENAI_API_KEY in Vercel env, see docs/AI.md). Next: B09.
- B03 verified locally 2026-12-17: lint, typecheck, test:unit
  45/45 (11 new auth tests), build WITHOUT env vars, runtime check
  (landing 200; /practice 307 → /login?error=auth-not-configured;
  login shows honest not-configured state), verify:checkpoint.
  @supabase/supabase-js 2.120.1 + @supabase/ssr 0.12.7 exact-pinned.
  Flows: signup+email verification, login, sign-out, password
  recovery, /auth/callback (bare profile on first login),
  onboarding (name, en/zh-Hant, required terms+AI consents,
  optional recording/marketing), idempotent pilot grant issuance
  (service role; migration 20261217000004 unique partial index).
  Protected /practice /feedback /story /onboarding via proxy.ts +
  server guard. See docs/AUTH.md for PM config checklist.
- Supabase project exists (qeiogegzwptmiwimjizd, free, us-east-1);
  migrations being applied separately. Vercel env vars not set yet.
- CEO decisions: pilot = one full 8-question session, entire
  features incl. summary; human feedback locked incl. pilot;
  event = future marketing; all accounts under drireneleemd;
  domain deferred. Repo: github.com/drireneleemd/matchatelier
  (private, B00–B04 pushed, CI green).
- Blockers: PM applies migrations/seed + sets Supabase auth URLs
  and Vercel env vars (docs/AUTH.md), then live auth smoke test.

- UI fix 2026-12-17 (CEO feedback): removed all milestone/internal
  labels from user-facing UI (no M2/M3, "Coming in...", "Locked in
  MVP"); workspace pages use neutral copy ("Your practice sessions
  will appear here."); landing/footer/metadata make no bilingual
  claim (bilingual illustrated later via mockup UI); header has
  Sign in + Get started, no language selector; feedback language
  lives in onboarding + new protected /settings account page
  (display name + feedback language, saved to profiles via RLS).
  Verified: lint, typecheck, test:unit 47/47, build, checkpoint.

- Mockup alignment 2026-12-17 (CEO provided ChatGPT mockups):
  navy sidebar + teal design language; route groups (public) top
  header vs (app) sidebar shell (Dashboard / Mock Interview /
  Feedback History / Settings + disabled Upgrade to Pro card, no
  fake checkout); new protected /dashboard (welcome, Start Mock
  Interview CTA, Interview Practice 0/1 pilot + Audio Analysis /
  Story Bank "Coming soon" stat cards, Recent Sessions honest
  empty state); /feedback rebuilt as mockup layout skeleton
  (summary, key strengths, tabs, question/answer/coaching columns,
  score ring "—/10", next steps) with honest empty state, no
  fabricated scores/data; post-auth landing is /dashboard.
  Verified: lint, typecheck, test:unit 52/52, build (14 routes),
  verify:checkpoint, runtime landing 200 + /dashboard,/feedback
  307 to login when unauthenticated/unconfigured.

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

- B06 done 2026-12-17 (local): answer autosave + revisioning.
  lib/autosave.ts AutosaveController (800ms debounce, Saving…/
  Saved/Unsaved/failed-Retry states, flush on blur/hide/unmount/
  finish/abandon, edits during in-flight save re-saved). Each
  settled save with changed content appends one answer_revisions
  row; unchanged body appends none; lost-response retry is
  idempotent. Conflict-safe: saves carry baseRevision, stale tab
  gets AnswerConflictError + UI notice with newer version and
  Use-saved/Keep-mine choice, never silent clobber (explicit Save
  form carries baseRevision too, no-JS fallback intact).
  localStorage draft backup restores unsaved text after refresh
  (stale-base draft surfaces as conflict). Finish flushes all,
  blocks on unsaved/conflict, still requires 8/8; abandon flushes
  then restores pilot. Verified: lint, typecheck, test:unit
  84/84 (12 controller + 5 revision/conflict tests), no-env build,
  verify:checkpoint, runtime landing 200 + /practice/[id] 307 to
  login when unconfigured. NOT yet verified against live Supabase.

- B07+B08 done 2026-12-17 (local): vendor-neutral AI feedback
  engine (ADR-0005: OpenAI first, swap-able). lib/ai AiProvider
  contract (analyzeAnswer/summarizeSession, structured JSON
  schemas + validation + guardrails: no fabricated facts, no
  Match guarantee/probability en/繁中), OpenAI implementation
  (default gpt-5.4-mini, AI_PROVIDER/AI_MODEL env, OPENAI_API_KEY
  server-only, honest not-configured state), fake provider for
  tests/dev. lib/feedback job service on jobs/job_attempts/
  reports/answer_feedback: durable job row first, inline
  processing in finish/retry request (MVP, documented in
  docs/AI.md), idempotent per session (one report), retry adds
  attempts, failed→analyzing. Per-answer feedback (worked/
  improve/suggested English replacement/follow-ups/5 mockup
  score categories) + summary/strengths/next steps; language
  from Settings. Cost controls: AI_MONTHLY_CAP_USD default 25
  pre-checked vs audit_events ai_usage ledger, per-session token
  budget, per-call max output; usage logged, content never.
  /feedback + /feedback/[sessionId] render real report in mockup
  layout; processing/failed-retry/not-configured/cap states
  honest. Finish now generates feedback and lands on feedback
  page. Verified: lint, typecheck, test:unit 100/100 (16 new:
  config/factory, schema/guardrails, OpenAI mocked fetch,
  generation/idempotency/language/cap/failure-retry/cross-owner),
  no-env build (16 routes), verify:checkpoint, runtime landing
  200 + /feedback,/feedback/[id] 307 to login unconfigured.
  NOT yet verified against live Supabase or real OpenAI (no key).

- Pilot gating + public nav fix 2026-12-17 (CEO feedback): public
  header/footer have NO app tabs (brand + Sign in + Get started
  only; Dashboard/Mock Interview/Feedback History/Settings exist
  only after login in the sidebar). Invite-only pilot: survey in
  CEO's FB group caps at 10 responses, selected emails added to
  new pilot_invites table (migration 20261217000006, RLS on, no
  client policies, service-role only); onboarding + Mock Interview
  page issue the pilot grant only to invited/claimed emails
  (claim idempotent) unless PILOT_OPEN=true (default false).
  Non-invited users keep their account and see honest invite-only
  state (no fake waitlist link). Admin SQL in docs/PILOT.md.
  PM: apply migration 000006 with 000001–000005 + seed.
  Verified: lint, typecheck, test:unit 109/109 (8 new gating +
  header/footer tests), build, verify:checkpoint.

- Landing pilot card removed 2026-12-17 (CEO feedback): landing
  no longer advertises the pilot / "Create free account" (pilot is
  invite-only via survey); hero, workspace cards, human-feedback
  locked teaser, Sign in/Get started header kept. Human-feedback
  card copy no longer mentions the pilot. Landing test pins no
  pilot/free-account copy. Verified: lint, typecheck,
  test:unit 110/110, build, verify:checkpoint.

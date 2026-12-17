# Build state

Updated: 2026-12-17 (B03 done, local).

- Current milestone: M1 in progress. B00–B04 done (B03 auth/
  onboarding, B04 entitlements). Next: B05 session CRUD (needs live
  Supabase env + migrations applied by PM; see docs/AUTH.md).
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

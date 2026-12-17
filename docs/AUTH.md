# Auth and onboarding (B03)

Supabase Auth (email/password) via `@supabase/supabase-js` 2.120.1 +
`@supabase/ssr` 0.12.7 (exact-pinned). Project:
https://qeiogegzwptmiwimjizd.supabase.co (created 2026-12-17, free,
us-east-1; migrations applied separately by PM).

## Flows

- `/signup` — email/password; verification email links to
  `/auth/callback`, which exchanges the code, creates a bare profile
  on first login, and routes incomplete profiles to `/onboarding`.
- `/login`, sign-out server action (`app/auth/actions.ts`).
- `/forgot-password` → reset email → `/reset-password` (code exchange
  + `updateUser`).
- `/onboarding` — display name, feedback language (`en` / `zh-Hant`,
  matching the `profiles` check constraint), required consents
  (terms, AI processing), optional separate consents (recording,
  marketing). Saves profile + consent rows (own rows, RLS), then
  issues the pilot grant.
- Pilot grant: server-side service-role issuance, `source='pilot'`,
  `plan_id='pilot_free'`, `session_allowance=1`, features
  `{entire_features:true, summary_feedback:true, human_feedback:false}`.
  Idempotent in code (`lib/auth/pilot-grant.ts`) and at the DB level
  (unique partial index, migration `20261217000004`). Missing
  service-role key = honest warning, never fake success.
- Protected: `/practice`, `/feedback`, `/story`, `/onboarding`
  (proxy.ts session refresh + redirect, plus server `requireUser`
  guard on each page). Unauthenticated → `/login?next=...`;
  `next` is sanitized against open redirects.

## Without env vars

App builds and landing renders; auth pages show "Accounts are not
configured yet on this deployment" and protected routes redirect
there. Verified locally 2026-12-17 (build + runtime curl checks).

## PM configuration checklist

Supabase dashboard (project qeiogegzwptmiwimjizd):
1. Authentication → URL Configuration: Site URL = production URL
   (Vercel URL until domain decided); Redirect URLs add
   `<site>/auth/callback`, `<site>/reset-password`, and the same for
   localhost:3000 and any Vercel preview domain pattern used.
2. Authentication → Providers → Email: enabled; "Confirm email" ON
   (verification flow above assumes it). Decide minimum password
   length ≥ 8 to match app validation.
3. Apply migrations 20261217000001–000006 + `supabase/seed.sql`
   (plans incl. `pilot_free` must exist before pilot grant issuance).
4. Project Settings → API: copy Project URL, anon/publishable key,
   and service-role key into Vercel env (below). Service-role key is
   server-only; never expose as NEXT_PUBLIC_*.

Vercel project env vars (Production + Preview as appropriate):
- `NEXT_PUBLIC_SUPABASE_URL` = https://qeiogegzwptmiwimjizd.supabase.co
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` = anon/publishable key
- `SUPABASE_SERVICE_ROLE_KEY` = service-role key (server only)

Then redeploy and smoke-test: signup → verify email → onboarding →
pilot grant row exists (grants table, source='pilot') → /practice
loads signed-in, redirects signed-out.

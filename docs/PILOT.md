> Current authority: ADR-0007-recorded-pilot.md. Recording REQUIRED; up to 6 questions OR 24 recorded minutes, whichever comes first; no per-answer deadline. Raw audio 7 days; keep accounts; $1/session AI ceiling and $50/month app AI ceiling. A0 blocks interview start/completion until A1/A2. Sunny owns PR #1 and migration 000007.

# Pilot tester control (invite-only)

CEO decision 2026-12-17: pilot testers are recruited via a survey in
Irene's Facebook group; the form stops collecting after **10
responses**. Selected testers are added to Supabase `pilot_invites`;
only those emails receive the pilot grant (one full 6-question
session + AI feedback). Public signup stays open — an account alone
spends nothing; the scarce pilot session/AI budget is gated.

## How it works

- Migration `20261217000006_pilot_invites.sql` creates
  `pilot_invites` (email unique/lowercase, status
  invited/claimed/revoked, claimed_by profile FK). RLS on, **no
  client policies** — service role / SQL editor only.
- Onboarding (and the Mock Interview page, for people invited after
  signup) checks the signed-in email against `pilot_invites`:
  - `invited` → claimed idempotently for that user, grant issued.
  - `claimed` by the same user → grant issued (idempotent).
  - not listed / `revoked` / claimed by someone else → no grant;
    honest invite-only state, no fake waitlist link.
- `PILOT_OPEN=true` (Vercel env) bypasses invites for everyone.
  Default false. Use only for a deliberate open launch.

## Add the 10 testers (Supabase SQL editor)

Replace the placeholder emails with the selected survey emails
(lowercase; they must sign up with the same email):

```sql
insert into public.pilot_invites (email) values
  ('tester1@example.com'),
  ('tester2@example.com')
  -- ... up to the 10 selected
on conflict (email) do nothing;
```

## Revoke / check

```sql
-- Revoke (before they claim; a claimed grant already issued is
-- removed by deleting their grants row with source='pilot'):
update public.pilot_invites set status = 'revoked'
where email = 'tester1@example.com';

-- Who has claimed:
select email, status, claimed_at from public.pilot_invites
order by created_at;
```

## Cap

The 10-person cap is enforced by the survey form closing at 10
responses + only those emails being inserted here. There is no
self-serve path to a pilot grant while `PILOT_OPEN` is false.

-- Invite-only pilot gating (CEO 2026-12-17): selected testers (survey
-- capped at 10) are added here; onboarding issues the pilot grant only
-- to invited emails unless PILOT_OPEN=true. Service-role only: RLS on,
-- no client policies, so anon/authenticated clients cannot read or
-- write invites. Admin adds rows via SQL editor (docs/PILOT.md).

create table public.pilot_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  status text not null default 'invited'
    check (status in ('invited', 'claimed', 'revoked')),
  claimed_by uuid references public.profiles (id) on delete set null,
  claimed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (email = lower(email))
);
create unique index pilot_invites_email_idx on public.pilot_invites (email);
alter table public.pilot_invites enable row level security;
-- Intentionally no policies: only the service role (bypasses RLS) and
-- the SQL editor can access this table.
create trigger pilot_invites_set_updated_at
  before update on public.pilot_invites
  for each row execute function public.set_updated_at();

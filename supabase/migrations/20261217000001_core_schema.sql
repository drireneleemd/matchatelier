-- B02 core MVP schema (Supabase Postgres). No speculative later-phase tables:
-- no media/audio (B16), chat (B12), campaigns/event codes (deferred),
-- billing/webhooks (B19), notifications (B22), peer matching, ERAS docs.
-- Every private table carries owner_id; child tables use composite FKs
-- (parent_id, owner_id) so a row can never point at another user's parent.
-- owner_id defaults to auth.uid(); client-supplied owner ids are never
-- trusted because RLS WITH CHECK (migration 2) pins owner_id = auth.uid().

create extension if not exists pgcrypto;

-- Local plain-Postgres stub so migrations can be applied outside Supabase
-- for testing. In Supabase, auth.uid() already exists and this is a no-op.
do $$
begin
  if not exists (select 1 from pg_namespace where nspname = 'auth') then
    create schema auth;
  end if;
  if not exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'auth' and p.proname = 'uid'
  ) then
    execute 'create function auth.uid() returns uuid language sql stable as $f$ select nullif(current_setting(''request.jwt.claim.sub'', true), '''')::uuid $f$';
  end if;
end $$;

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- profiles: id is the Supabase auth user id (FK added conditionally below).
create table public.profiles (
  id uuid primary key,
  display_name text,
  feedback_language text not null default 'en'
    check (feedback_language in ('en', 'zh-Hant')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
do $$
begin
  if exists (select 1 from information_schema.tables
             where table_schema = 'auth' and table_name = 'users') then
    alter table public.profiles
      add constraint profiles_id_auth_fk
      foreign key (id) references auth.users (id) on delete cascade;
  end if;
end $$;

-- Shared, non-private content. Written by server/admin only (see RLS).
create table public.question_versions (
  id uuid primary key default gen_random_uuid(),
  slug text not null,
  version integer not null check (version >= 1),
  prompt_en text not null,
  category text not null default 'general',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (slug, version)
);

create table public.plans (
  id text primary key,
  name text not null,
  is_active boolean not null default true,
  features jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Private tables -----------------------------------------------------------
create table public.sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  status text not null default 'draft'
    check (status in ('draft','in_progress','submitted','analyzing','completed','failed')),
  question_count integer check (question_count is null or question_count > 0),
  started_at timestamptz,
  submitted_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);

create table public.answers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  session_id uuid not null,
  question_version_id uuid not null references public.question_versions (id),
  position integer not null check (position >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, position),
  unique (id, owner_id),
  foreign key (session_id, owner_id)
    references public.sessions (id, owner_id) on delete cascade
);

-- Immutable revision history (autosave/retry); no update/delete policies.
create table public.answer_revisions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  answer_id uuid not null,
  revision_no integer not null check (revision_no >= 1),
  body text not null,
  created_at timestamptz not null default now(),
  unique (answer_id, revision_no),
  foreign key (answer_id, owner_id)
    references public.answers (id, owner_id) on delete cascade
);

-- Server-managed processing (service role writes; users read their own).
create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  session_id uuid,
  kind text not null
    check (kind in ('analyze_session','coach_story','coach_chat','transcribe_audio')),
  status text not null default 'queued'
    check (status in ('queued','running','succeeded','failed','cancelled')),
  idempotency_key text not null,
  provider text, model text,
  prompt_version text, rubric_version text, schema_version text,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, idempotency_key),
  unique (id, owner_id),
  foreign key (session_id, owner_id)
    references public.sessions (id, owner_id) on delete cascade
);

create table public.job_attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  job_id uuid not null,
  attempt_no integer not null check (attempt_no >= 1),
  status text not null check (status in ('running','succeeded','failed')),
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  usage jsonb not null default '{}'::jsonb,
  error_code text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  unique (job_id, attempt_no),
  foreign key (job_id, owner_id)
    references public.jobs (id, owner_id) on delete cascade
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  session_id uuid not null,
  version integer not null default 1 check (version >= 1),
  summary jsonb not null default '{}'::jsonb,
  provider text, model text, rubric_version text, schema_version text,
  created_at timestamptz not null default now(),
  unique (session_id, version),
  unique (id, owner_id),
  foreign key (session_id, owner_id)
    references public.sessions (id, owner_id) on delete cascade
);

create table public.answer_feedback (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  report_id uuid not null,
  answer_id uuid not null,
  feedback jsonb not null default '{}'::jsonb,
  suggested_sentence_en text,
  explanation text,
  created_at timestamptz not null default now(),
  unique (report_id, answer_id),
  foreign key (report_id, owner_id)
    references public.reports (id, owner_id) on delete cascade,
  foreign key (answer_id, owner_id)
    references public.answers (id, owner_id) on delete cascade
);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  title text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id)
);

create table public.story_revisions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  story_id uuid not null,
  revision_no integer not null check (revision_no >= 1),
  body jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (story_id, revision_no),
  foreign key (story_id, owner_id)
    references public.stories (id, owner_id) on delete cascade
);

-- Entitlements. Pilot grant: source='pilot', session_allowance=1,
-- features snapshot {entire_features:true, summary_feedback:true,
-- human_feedback:false} (human feedback paid/locked in MVP).
create table public.grants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  plan_id text not null references public.plans (id),
  source text not null check (source in ('pilot','payment','admin')),
  status text not null default 'active'
    check (status in ('active','exhausted','expired','revoked')),
  session_allowance integer not null check (session_allowance >= 0),
  features jsonb not null default '{}'::jsonb,
  starts_at timestamptz not null default now(),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, owner_id),
  check (expires_at is null or expires_at > starts_at)
);

create table public.usage_reservations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  grant_id uuid not null,
  session_id uuid,
  operation text not null default 'full_session'
    check (operation in ('full_session')),
  status text not null default 'reserved'
    check (status in ('reserved','settled','released')),
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  settled_at timestamptz,
  unique (owner_id, idempotency_key),
  unique (id, owner_id),
  foreign key (grant_id, owner_id)
    references public.grants (id, owner_id) on delete cascade,
  foreign key (session_id, owner_id)
    references public.sessions (id, owner_id) on delete set null (session_id)
);

-- Append-only ledger; B04 resolver settles/releases via service role.
create table public.usage_ledger (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  grant_id uuid not null,
  reservation_id uuid,
  entry_type text not null
    check (entry_type in ('reserve','settle','release','adjust')),
  quantity integer not null,
  reason text,
  created_at timestamptz not null default now(),
  foreign key (grant_id, owner_id)
    references public.grants (id, owner_id) on delete cascade,
  foreign key (reservation_id, owner_id)
    references public.usage_reservations (id, owner_id) on delete set null (reservation_id)
);

create table public.consents (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  consent_type text not null
    check (consent_type in ('terms','ai_processing','recording','marketing','peer_sharing')),
  policy_version text not null,
  granted boolean not null,
  created_at timestamptz not null default now()
);

create table public.audit_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid,
  actor_id uuid,
  event_type text not null,
  entity_type text,
  entity_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index sessions_owner_idx on public.sessions (owner_id, created_at desc);
create index answers_session_idx on public.answers (session_id, position);
create index jobs_owner_status_idx on public.jobs (owner_id, status);
create index grants_owner_status_idx on public.grants (owner_id, status);
create index usage_ledger_grant_idx on public.usage_ledger (grant_id, created_at);
create index audit_events_owner_idx on public.audit_events (owner_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['profiles','sessions','answers','jobs','stories','grants']
  loop
    execute format(
      'create trigger %I_set_updated_at before update on public.%I
       for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- B02 row-level security. Model:
-- * User-writable private tables: own-row select/insert/update/delete.
-- * Immutable histories (revisions, consents): own select/insert only.
-- * Server-managed tables (jobs, reports, grants, usage, audit): own
--   select only; writes happen via service role (B04/B07/B08), which
--   bypasses RLS but must still check ownership in server code.
-- * Shared content (question_versions, plans): authenticated select only.
-- WITH CHECK pins owner_id = auth.uid() so a client cannot forge ownership.

alter table public.profiles enable row level security;
alter table public.question_versions enable row level security;
alter table public.plans enable row level security;
alter table public.sessions enable row level security;
alter table public.answers enable row level security;
alter table public.answer_revisions enable row level security;
alter table public.jobs enable row level security;
alter table public.job_attempts enable row level security;
alter table public.reports enable row level security;
alter table public.answer_feedback enable row level security;
alter table public.stories enable row level security;
alter table public.story_revisions enable row level security;
alter table public.grants enable row level security;
alter table public.usage_reservations enable row level security;
alter table public.usage_ledger enable row level security;
alter table public.consents enable row level security;
alter table public.audit_events enable row level security;

-- profiles: id is the owner.
create policy profiles_select_own on public.profiles
  for select to authenticated using (id = auth.uid());
create policy profiles_insert_own on public.profiles
  for insert to authenticated with check (id = auth.uid());
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_delete_own on public.profiles
  for delete to authenticated using (id = auth.uid());

-- Shared content: read-only for signed-in users, no client writes.
create policy question_versions_select_authenticated on public.question_versions
  for select to authenticated using (is_active);
create policy plans_select_authenticated on public.plans
  for select to authenticated using (is_active);

-- User-writable private tables.
create policy sessions_select_own on public.sessions
  for select to authenticated using (owner_id = auth.uid());
create policy sessions_insert_own on public.sessions
  for insert to authenticated with check (owner_id = auth.uid());
create policy sessions_update_own on public.sessions
  for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy sessions_delete_own on public.sessions
  for delete to authenticated using (owner_id = auth.uid());

create policy answers_select_own on public.answers
  for select to authenticated using (owner_id = auth.uid());
create policy answers_insert_own on public.answers
  for insert to authenticated with check (owner_id = auth.uid());
create policy answers_update_own on public.answers
  for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy answers_delete_own on public.answers
  for delete to authenticated using (owner_id = auth.uid());

create policy stories_select_own on public.stories
  for select to authenticated using (owner_id = auth.uid());
create policy stories_insert_own on public.stories
  for insert to authenticated with check (owner_id = auth.uid());
create policy stories_update_own on public.stories
  for update to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy stories_delete_own on public.stories
  for delete to authenticated using (owner_id = auth.uid());

-- Immutable histories: select/insert own only (no update/delete policy).
create policy answer_revisions_select_own on public.answer_revisions
  for select to authenticated using (owner_id = auth.uid());
create policy answer_revisions_insert_own on public.answer_revisions
  for insert to authenticated with check (owner_id = auth.uid());

create policy story_revisions_select_own on public.story_revisions
  for select to authenticated using (owner_id = auth.uid());
create policy story_revisions_insert_own on public.story_revisions
  for insert to authenticated with check (owner_id = auth.uid());

create policy consents_select_own on public.consents
  for select to authenticated using (owner_id = auth.uid());
create policy consents_insert_own on public.consents
  for insert to authenticated with check (owner_id = auth.uid());

-- Server-managed: select own only.
create policy jobs_select_own on public.jobs
  for select to authenticated using (owner_id = auth.uid());
create policy job_attempts_select_own on public.job_attempts
  for select to authenticated using (owner_id = auth.uid());
create policy reports_select_own on public.reports
  for select to authenticated using (owner_id = auth.uid());
create policy answer_feedback_select_own on public.answer_feedback
  for select to authenticated using (owner_id = auth.uid());
create policy grants_select_own on public.grants
  for select to authenticated using (owner_id = auth.uid());
create policy usage_reservations_select_own on public.usage_reservations
  for select to authenticated using (owner_id = auth.uid());
create policy usage_ledger_select_own on public.usage_ledger
  for select to authenticated using (owner_id = auth.uid());
create policy audit_events_select_own on public.audit_events
  for select to authenticated using (owner_id = auth.uid());

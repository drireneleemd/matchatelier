-- ADR-0014 foundation only. Does not activate the new lifecycle or rewrite legacy credits.
-- Payment truth must be supplied by a verified server-side billing integration, never profile flags.
create table public.paid_review_entitlements (
 owner_id uuid primary key references auth.users(id),
 payment_reference text not null check(length(trim(payment_reference)) between 1 and 200),
 starts_at timestamptz not null,
 expires_at timestamptz not null,
 revoked_at timestamptz,
 check(expires_at>starts_at)
);
alter table public.paid_review_entitlements enable row level security;
revoke all on public.paid_review_entitlements from public,anon,authenticated;
grant select,insert,update,delete on public.paid_review_entitlements to service_role;

-- A separate table avoids adding user-writable paid flags to sessions or profiles.
create table public.session_policy_snapshots (
 session_id uuid primary key,
 owner_id uuid not null,
 policy_version integer not null default 3 check(policy_version=3),
 paid_review boolean not null default false,
 max_recorded_ms integer not null default 1800000 check(max_recorded_ms=1800000),
 minimum_completed_answers integer not null default 5 check(minimum_completed_answers=5),
 created_at timestamptz not null default clock_timestamp(),
 foreign key(session_id,owner_id) references public.sessions(id,owner_id)
);
alter table public.session_policy_snapshots enable row level security;
revoke all on public.session_policy_snapshots from public,anon,authenticated;
grant select on public.session_policy_snapshots to authenticated;
grant select,insert on public.session_policy_snapshots to service_role;
create policy session_policy_owner_read on public.session_policy_snapshots for select to authenticated using(owner_id=auth.uid());

create function public.guard_session_policy_snapshot() returns trigger
language plpgsql set search_path='' as $$
begin
 raise exception 'immutable_session_policy_snapshot';
end $$;
create trigger session_policy_immutable before update or delete on public.session_policy_snapshots
for each row execute function public.guard_session_policy_snapshot();

-- One lifetime claim per owner. The future atomic Start RPC must insert this in the same
-- transaction as session creation. Abandon/refund policy requires explicit release review.
create table public.free_session_claims (
 owner_id uuid primary key references auth.users(id),
 session_id uuid not null unique,
 claimed_at timestamptz not null default clock_timestamp(),
 foreign key(session_id,owner_id) references public.sessions(id,owner_id)
);
alter table public.free_session_claims enable row level security;
revoke all on public.free_session_claims from public,anon,authenticated;
grant select on public.free_session_claims to authenticated;
grant select,insert on public.free_session_claims to service_role;
create policy free_session_claim_owner_read on public.free_session_claims for select to authenticated using(owner_id=auth.uid());
create trigger free_session_claim_immutable before update or delete on public.free_session_claims
for each row execute function public.guard_session_policy_snapshot();

-- No backfill: admin/campaign/pilot grants are not proof of paid subscription.
-- No existing session, grant, ledger entry, report or queued job is modified.

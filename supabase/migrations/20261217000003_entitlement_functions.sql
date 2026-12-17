-- B04 atomic entitlement functions. UNAPPLIED: no Supabase project or
-- live DB exists yet (CEO/PM action). Apply with the other migrations
-- via `supabase db reset` (local) / migration flow (preview, prod).
--
-- Mirrors lib/entitlements/ (resolver.ts + in-memory.ts) atomically:
-- per-owner advisory transaction lock serializes reserve/settle/
-- release; grant rows are locked FOR UPDATE; idempotency is backed
-- by unique (owner_id, idempotency_key) on usage_reservations.
-- Functions are SECURITY DEFINER but executable by service_role
-- only: clients keep select-own RLS and cannot call these.
-- Ledger convention: reserve -1, settle 0, release +1, adjust signed.

create index if not exists usage_reservations_grant_status_idx
  on public.usage_reservations (grant_id, status);

create or replace function public.reserve_full_session(
  p_owner_id uuid,
  p_idempotency_key text,
  p_session_id uuid default null
) returns public.usage_reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.usage_reservations;
  v_grant public.grants;
  v_reservation public.usage_reservations;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text, 0));

  select * into v_existing
  from public.usage_reservations
  where owner_id = p_owner_id and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.session_id is not null
       and p_session_id is not null
       and v_existing.session_id <> p_session_id then
      raise exception 'idempotency_conflict' using errcode = 'P0001';
    end if;
    return v_existing;  -- idempotent retry: no second consumption
  end if;

  -- Earliest-expiring eligible bucket first (never-expiring last).
  select g.* into v_grant
  from public.grants g
  where g.owner_id = p_owner_id
    and g.status = 'active'
    and g.starts_at <= now()
    and (g.expires_at is null or g.expires_at > now())
    and g.session_allowance > (
      select count(*) from public.usage_reservations r
      where r.grant_id = g.id and r.status in ('reserved', 'settled')
    )
  order by g.expires_at nulls last, g.starts_at, g.created_at, g.id
  for update of g
  limit 1;

  if not found then
    raise exception 'insufficient_allowance' using errcode = 'P0001';
  end if;

  insert into public.usage_reservations
    (owner_id, grant_id, session_id, operation, status, idempotency_key)
  values
    (p_owner_id, v_grant.id, p_session_id, 'full_session', 'reserved',
     p_idempotency_key)
  returning * into v_reservation;

  insert into public.usage_ledger
    (owner_id, grant_id, reservation_id, entry_type, quantity)
  values (p_owner_id, v_grant.id, v_reservation.id, 'reserve', -1);

  return v_reservation;
end $$;

create or replace function public.settle_reservation(
  p_owner_id uuid,
  p_reservation_id uuid
) returns public.usage_reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reservation public.usage_reservations;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text, 0));
  select * into v_reservation
  from public.usage_reservations
  where id = p_reservation_id and owner_id = p_owner_id
  for update;
  if not found then
    raise exception 'reservation_not_found' using errcode = 'P0001';
  end if;
  if v_reservation.status = 'settled' then
    return v_reservation;  -- idempotent repeat
  end if;
  if v_reservation.status <> 'reserved' then
    raise exception 'invalid_reservation_transition' using errcode = 'P0001';
  end if;
  update public.usage_reservations
  set status = 'settled', settled_at = now()
  where id = p_reservation_id
  returning * into v_reservation;
  insert into public.usage_ledger
    (owner_id, grant_id, reservation_id, entry_type, quantity)
  values (p_owner_id, v_reservation.grant_id, v_reservation.id, 'settle', 0);
  return v_reservation;
end $$;

create or replace function public.release_reservation(
  p_owner_id uuid,
  p_reservation_id uuid,
  p_reason text default null
) returns public.usage_reservations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reservation public.usage_reservations;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text, 0));
  select * into v_reservation
  from public.usage_reservations
  where id = p_reservation_id and owner_id = p_owner_id
  for update;
  if not found then
    raise exception 'reservation_not_found' using errcode = 'P0001';
  end if;
  if v_reservation.status = 'released' then
    return v_reservation;  -- idempotent repeat; allowance restored once
  end if;
  if v_reservation.status <> 'reserved' then
    raise exception 'invalid_reservation_transition' using errcode = 'P0001';
  end if;
  update public.usage_reservations
  set status = 'released'
  where id = p_reservation_id
  returning * into v_reservation;
  insert into public.usage_ledger
    (owner_id, grant_id, reservation_id, entry_type, quantity, reason)
  values (p_owner_id, v_reservation.grant_id, v_reservation.id,
          'release', 1, p_reason);
  return v_reservation;
end $$;

-- Server-only: no client role may execute these.
revoke all on function public.reserve_full_session(uuid, text, uuid)
  from public;
revoke all on function public.settle_reservation(uuid, uuid) from public;
revoke all on function public.release_reservation(uuid, uuid, text)
  from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function '
      || 'public.reserve_full_session(uuid, text, uuid) to service_role';
    execute 'grant execute on function '
      || 'public.settle_reservation(uuid, uuid) to service_role';
    execute 'grant execute on function '
      || 'public.release_reservation(uuid, uuid, text) to service_role';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function '
      || 'public.reserve_full_session(uuid, text, uuid) from anon';
    execute 'revoke all on function '
      || 'public.settle_reservation(uuid, uuid) from anon';
    execute 'revoke all on function '
      || 'public.release_reservation(uuid, uuid, text) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function '
      || 'public.reserve_full_session(uuid, text, uuid) from authenticated';
    execute 'revoke all on function '
      || 'public.settle_reservation(uuid, uuid) from authenticated';
    execute 'revoke all on function '
      || 'public.release_reservation(uuid, uuid, text) from authenticated';
  end if;
end $$;

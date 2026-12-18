-- Cost holds are independent of the interview allowance reservation.
-- Never cascade-delete financial history when a session/account is removed.
create table public.ai_cost_holds (
  id uuid primary key,
  session_id uuid not null references public.sessions(id) on delete restrict,
  owner_id uuid not null,
  month_start date not null,
  ceiling_microusd bigint not null check (ceiling_microusd between 1 and 1000000),
  charged_microusd bigint not null check (charged_microusd >= 0),
  state text not null check (state in ('reserved','dispatched','settled','released')),
  created_at timestamptz not null default clock_timestamp(),
  check (charged_microusd <= ceiling_microusd),
  check (state <> 'released' or charged_microusd = 0)
);
create index ai_cost_holds_month on public.ai_cost_holds(month_start);
create index ai_cost_holds_session on public.ai_cost_holds(session_id);
alter table public.ai_cost_holds enable row level security;
revoke all on public.ai_cost_holds from public, anon, authenticated;
grant all on public.ai_cost_holds to service_role;

-- All transitions share one transaction advisory lock. Pilot scale: correctness
-- before throughput; session cap spans months, app cap uses UTC calendar month.
create function public.ai_reserve_cost(p_id uuid,p_session uuid,p_ceiling bigint)
returns uuid language plpgsql security definer set search_path=public as $$
declare h public.ai_cost_holds; v_owner uuid; v_month date;
begin
  if p_id is null or p_ceiling is null or p_ceiling < 1 or p_ceiling > 1000000 then
    raise exception 'ai_invalid_reservation';
  end if;
  perform pg_advisory_xact_lock(72419,2);
  select * into h from public.ai_cost_holds where id=p_id;
  if found then
    if h.session_id <> p_session or h.ceiling_microusd <> p_ceiling then
      raise exception 'ai_reservation_key_conflict';
    end if;
    return h.id;
  end if;
  select owner_id into v_owner from public.sessions where id=p_session;
  if not found then raise exception 'ai_session_missing'; end if;
  v_month := date_trunc('month',clock_timestamp() at time zone 'UTC')::date;
  if (select coalesce(sum(charged_microusd),0) from public.ai_cost_holds where session_id=p_session) + p_ceiling > 1000000 then
    raise exception 'ai_session_budget_exhausted';
  end if;
  if (select coalesce(sum(charged_microusd),0) from public.ai_cost_holds where month_start=v_month) + p_ceiling > 50000000 then
    raise exception 'ai_month_budget_exhausted';
  end if;
  insert into public.ai_cost_holds(id,session_id,owner_id,month_start,ceiling_microusd,charged_microusd,state)
    values(p_id,p_session,v_owner,v_month,p_ceiling,p_ceiling,'reserved');
  return p_id;
end $$;

-- At most one caller obtains dispatch authorization. A retry of this RPC returns
-- false. Crash/response loss after dispatch retains the entire cost ceiling.
create function public.ai_dispatch_cost(p_id uuid)
returns boolean language plpgsql security definer set search_path=public as $$
declare h public.ai_cost_holds; v_month date;
begin
  perform pg_advisory_xact_lock(72419,2);
  select * into h from public.ai_cost_holds where id=p_id for update;
  if not found then raise exception 'ai_reservation_missing'; end if;
  if h.state <> 'reserved' then return false; end if;
  v_month := date_trunc('month',clock_timestamp() at time zone 'UTC')::date;
  if v_month <> h.month_start then
    if (select coalesce(sum(charged_microusd),0) from public.ai_cost_holds where month_start=v_month) + h.charged_microusd > 50000000 then
      raise exception 'ai_month_budget_exhausted';
    end if;
  end if;
  update public.ai_cost_holds set state='dispatched',month_start=v_month where id=p_id;
  return true;
end $$;

-- A known billed amount may shrink a dispatched hold. NULL keeps its full ceiling.
-- A pre-dispatch release is safe; a dispatched/unknown attempt cannot be released.
create function public.ai_finish_cost(p_id uuid,p_actual bigint)
returns void language plpgsql security definer set search_path=public as $$
declare h public.ai_cost_holds;
begin
  perform pg_advisory_xact_lock(72419,2);
  select * into h from public.ai_cost_holds where id=p_id for update;
  if not found then raise exception 'ai_reservation_missing'; end if;
  if p_actual is null then return; end if;
  if p_actual < 0 or p_actual > h.ceiling_microusd then raise exception 'ai_cost_outside_hold'; end if;
  if h.state = 'settled' then
    if h.charged_microusd <> p_actual then raise exception 'ai_cost_conflict'; end if;
    return;
  end if;
  if h.state <> 'dispatched' then raise exception 'ai_cost_not_dispatched'; end if;
  update public.ai_cost_holds set state='settled',charged_microusd=p_actual where id=p_id;
end $$;
create function public.ai_release_undispatched_cost(p_id uuid)
returns boolean language plpgsql security definer set search_path=public as $$
begin
  perform pg_advisory_xact_lock(72419,2);
  update public.ai_cost_holds set state='released',charged_microusd=0
    where id=p_id and state='reserved';
  return found;
end $$;
revoke all on function public.ai_reserve_cost(uuid,uuid,bigint) from public,anon,authenticated;
revoke all on function public.ai_dispatch_cost(uuid) from public,anon,authenticated;
revoke all on function public.ai_finish_cost(uuid,bigint) from public,anon,authenticated;
revoke all on function public.ai_release_undispatched_cost(uuid) from public,anon,authenticated;
grant execute on function public.ai_reserve_cost(uuid,uuid,bigint) to service_role;
grant execute on function public.ai_dispatch_cost(uuid) to service_role;
grant execute on function public.ai_finish_cost(uuid,bigint) to service_role;
grant execute on function public.ai_release_undispatched_cost(uuid) to service_role;

-- A2 queue primitives. Service only; owner UI must enqueue through authenticated actions.
alter table public.jobs
  add column payload jsonb not null default '{}'::jsonb,
  add column lease_token uuid,
  add column lease_expires_at timestamptz,
  add column available_at timestamptz not null default clock_timestamp(),
  add column attempt_count integer not null default 0 check (attempt_count >= 0),
  add column max_attempts integer not null default 3 check (max_attempts between 1 and 3);
create index jobs_claim_ready on public.jobs(available_at,created_at)
  where status in ('queued','running');

create function public.a2_enqueue_job(p_session uuid,p_kind text,p_key text,p_payload jsonb)
returns uuid language plpgsql security definer set search_path=public as $$
declare v_owner uuid; j public.jobs;
begin
  if p_kind is null or p_kind not in ('transcribe_audio','analyze_session') or p_key is null or length(p_key) not between 1 and 180
    or p_payload is null or jsonb_typeof(p_payload) <> 'object' or octet_length(p_payload::text)>200000 then
    raise exception 'job_invalid_input';
  end if;
  select owner_id into v_owner from public.sessions where id=p_session;
  if not found then raise exception 'job_session_missing'; end if;
  insert into public.jobs(owner_id,session_id,kind,idempotency_key,payload)
    values(v_owner,p_session,p_kind,p_key,p_payload)
    on conflict(owner_id,idempotency_key) do nothing;
  select * into j from public.jobs where owner_id=v_owner and idempotency_key=p_key;
  if j.session_id is distinct from p_session or j.kind <> p_kind or j.payload <> p_payload then
    raise exception 'job_key_conflict';
  end if;
  return j.id;
end $$;

create function public.a2_claim_job(p_lease_seconds integer default 180)
returns setof public.jobs language plpgsql security definer set search_path=public as $$
declare j public.jobs;
begin
  if p_lease_seconds is null or p_lease_seconds not between 30 and 300 then raise exception 'job_invalid_lease'; end if;
  select * into j from public.jobs
    where kind in ('transcribe_audio','analyze_session')
      and ((status='queued' and available_at<=clock_timestamp())
        or (status='running' and lease_expires_at<=clock_timestamp()))
    order by available_at,created_at,id for update skip locked limit 1;
  if not found then return; end if;
  if j.status='running' then
    update public.job_attempts set status='failed',finished_at=clock_timestamp(),error_code='lease_expired'
      where job_id=j.id and attempt_no=j.attempt_count and status='running';
  end if;
  if j.attempt_count>=j.max_attempts then
    update public.jobs set status='failed',error_code='job_attempts_exhausted',lease_token=null,lease_expires_at=null where id=j.id;
    return;
  end if;
  update public.jobs set status='running',attempt_count=attempt_count+1,
    lease_token=gen_random_uuid(),lease_expires_at=clock_timestamp()+make_interval(secs=>p_lease_seconds),error_code=null
    where id=j.id returning * into j;
  insert into public.job_attempts(owner_id,job_id,attempt_no,status) values(j.owner_id,j.id,j.attempt_count,'running');
  return next j;
end $$;

create function public.a2_finish_job(p_id uuid,p_token uuid,p_error text default null,p_retryable boolean default false)
returns boolean language plpgsql security definer set search_path=public as $$
declare j public.jobs; v_retry boolean;
begin
  select * into j from public.jobs where id=p_id for update;
  if not found or j.status<>'running' or j.lease_token is distinct from p_token
    or j.lease_expires_at<=clock_timestamp() then return false; end if;
  if p_error is not null and p_error !~ '^[a-z0-9_]{1,80}$' then raise exception 'job_invalid_error_code'; end if;
  v_retry:=p_error is not null and coalesce(p_retryable,false) and j.attempt_count<j.max_attempts;
  update public.job_attempts set status=case when p_error is null then 'succeeded' else 'failed' end,
    error_code=p_error,finished_at=clock_timestamp() where job_id=j.id and attempt_no=j.attempt_count;
  update public.jobs set status=case when p_error is null then 'succeeded' when v_retry then 'queued' else 'failed' end,
    error_code=p_error,lease_token=null,lease_expires_at=null,
    available_at=clock_timestamp()+make_interval(secs=>case when v_retry then 30*j.attempt_count else 0 end)
    where id=j.id;
  return true;
end $$;

-- Bridge cost dispatch to the current unexpired job lease. Once dispatched,
-- unknown outcomes remain held even if this lease expires or publication fails.
alter table public.ai_cost_holds add column dispatch_job_id uuid,add column dispatch_lease_token uuid;
create function public.a2_dispatch_job_cost(p_job uuid,p_token uuid,p_hold uuid)
returns boolean language plpgsql security definer set search_path=public as $$
declare j public.jobs; h public.ai_cost_holds;
begin
  select * into j from public.jobs where id=p_job for update;
  if not found or j.status<>'running' or j.lease_token is distinct from p_token
    or j.lease_expires_at<=clock_timestamp() then return false; end if;
  perform pg_advisory_xact_lock(72419,2);
  select * into h from public.ai_cost_holds where id=p_hold for update;
  if not found or h.session_id is distinct from j.session_id then raise exception 'job_cost_mismatch'; end if;
  if not public.ai_dispatch_cost(p_hold) then return false; end if;
  update public.ai_cost_holds set dispatch_job_id=p_job,dispatch_lease_token=p_token where id=p_hold;
  return true;
end $$;
revoke all on function public.a2_enqueue_job(uuid,text,text,jsonb) from public,anon,authenticated;
revoke all on function public.a2_claim_job(integer) from public,anon,authenticated;
revoke all on function public.a2_finish_job(uuid,uuid,text,boolean) from public,anon,authenticated;
revoke all on function public.a2_dispatch_job_cost(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.a2_enqueue_job(uuid,text,text,jsonb) to service_role;
grant execute on function public.a2_claim_job(integer) to service_role;
grant execute on function public.a2_finish_job(uuid,uuid,text,boolean) to service_role;
grant execute on function public.a2_dispatch_job_cost(uuid,uuid,uuid) to service_role;

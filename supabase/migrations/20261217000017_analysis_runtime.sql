-- Runtime checkpoints are service-only, immutable and bound to confirmed inputs.
create table public.analysis_checkpoints (
 job_id uuid not null references public.jobs(id), step text not null,
 result jsonb not null check(jsonb_typeof(result)='object'),
 provider text not null, model text not null,
 created_at timestamptz not null default clock_timestamp(),
 primary key(job_id,step)
);
alter table public.analysis_checkpoints enable row level security;
revoke all on public.analysis_checkpoints from public,anon,authenticated;
grant all on public.analysis_checkpoints to service_role;

create function public.a2_reserve_analysis_cost(p_job uuid,p_token uuid,p_hold uuid,p_ceiling bigint)
returns uuid language plpgsql security definer set search_path='' as $$
declare j public.jobs;
begin
 select * into j from public.jobs where id=p_job for update;
 if not found or j.kind<>'analyze_session' or j.payload->>'version' is distinct from 'a2'
 or j.status<>'running' or j.lease_token is distinct from p_token or j.lease_expires_at<=clock_timestamp() then raise exception 'job_stale_lease'; end if;
 return public.ai_reserve_cost(p_hold,j.session_id,p_ceiling);
end $$;
create function public.a2_checkpoint_analysis(p_job uuid,p_token uuid,p_step text,p_result jsonb,p_provider text,p_model text)
returns void language plpgsql security definer set search_path='' as $$
declare j public.jobs;
begin
 select * into j from public.jobs where id=p_job for update;
 if not found or j.kind<>'analyze_session' or j.payload->>'version' is distinct from 'a2'
 or j.status<>'running' or j.lease_token is distinct from p_token or j.lease_expires_at<=clock_timestamp() then raise exception 'job_stale_lease'; end if;
 if p_step is null or (p_step<>'summary' and not exists(select 1 from public.analysis_inputs where job_id=p_job and answer_id::text=p_step))
 or jsonb_typeof(p_result) is distinct from 'object' or coalesce(length(p_provider),0)=0 or coalesce(length(p_model),0)=0 then raise exception 'analysis_invalid_checkpoint'; end if;
 if p_step='summary' and (select count(*) from public.analysis_checkpoints where job_id=p_job and step<>'summary')<>(select count(*) from public.analysis_inputs where job_id=p_job) then raise exception 'analysis_answers_incomplete'; end if;
 insert into public.analysis_checkpoints(job_id,step,result,provider,model) values(p_job,p_step,p_result,p_provider,p_model)
 on conflict(job_id,step) do nothing;
end $$;
alter table public.jobs add column analysis_failure_count integer not null default 0 check(analysis_failure_count>=0);
create function public.a2_yield_analysis(p_job uuid,p_token uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.a2_finish_job(p_job,p_token,null,false) then raise exception 'job_stale_lease'; end if;
 -- Completed checkpoints retain their audit attempt and do not consume failure budget.
 update public.jobs set status='queued',available_at=clock_timestamp() where id=p_job;
end $$;
revoke all on function public.a2_reserve_analysis_cost(uuid,uuid,uuid,bigint) from public,anon,authenticated;
revoke all on function public.a2_checkpoint_analysis(uuid,uuid,text,jsonb,text,text) from public,anon,authenticated;
revoke all on function public.a2_yield_analysis(uuid,uuid) from public,anon,authenticated;
grant execute on function public.a2_reserve_analysis_cost(uuid,uuid,uuid,bigint) to service_role;
grant execute on function public.a2_checkpoint_analysis(uuid,uuid,text,jsonb,text,text) to service_role;
grant execute on function public.a2_yield_analysis(uuid,uuid) to service_role;

create or replace function public.a2_claim_analysis(p_lease_seconds integer default 300)
returns setof public.jobs language plpgsql security definer set search_path='' as $$
declare j public.jobs;
begin
 if p_lease_seconds is null or p_lease_seconds not between 30 and 300 then raise exception 'job_invalid_lease'; end if;
 select * into j from public.jobs where kind='analyze_session' and payload->>'version'='a2'
 and ((status='queued' and available_at<=clock_timestamp()) or (status='running' and lease_expires_at<=clock_timestamp()))
 order by available_at,created_at,id for update skip locked limit 1;
 if not found then return; end if;
 if j.status='running' then
 update public.jobs set analysis_failure_count=analysis_failure_count+1 where id=j.id returning * into j;
 update public.job_attempts set status='failed',finished_at=clock_timestamp(),error_code='lease_expired'
 where job_id=j.id and attempt_no=j.attempt_count and status='running';
 end if;
 if j.analysis_failure_count>=j.max_attempts then
 update public.jobs set status='failed',error_code='job_attempts_exhausted',lease_token=null,lease_expires_at=null where id=j.id;
 return;
 end if;
 update public.jobs set status='running',attempt_count=attempt_count+1,lease_token=gen_random_uuid(),
 lease_expires_at=clock_timestamp()+make_interval(secs=>p_lease_seconds),error_code=null where id=j.id returning * into j;
 insert into public.job_attempts(owner_id,job_id,attempt_no,status) values(j.owner_id,j.id,j.attempt_count,'running');
 return next j;
end $$;

create function public.a2_fail_analysis(p_job uuid,p_token uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare j public.jobs;
begin
 select * into j from public.jobs where id=p_job for update;
 if not found or j.kind<>'analyze_session' or j.payload->>'version' is distinct from 'a2'
 or j.status<>'running' or j.lease_token is distinct from p_token or j.lease_expires_at<=clock_timestamp() then return false; end if;
 update public.job_attempts set status='failed',finished_at=clock_timestamp(),error_code='analysis_attempt_failed' where job_id=p_job and attempt_no=j.attempt_count;
 update public.jobs set analysis_failure_count=analysis_failure_count+1,
 status=case when analysis_failure_count+1<max_attempts then 'queued' else 'failed' end,
 error_code='analysis_attempt_failed',lease_token=null,lease_expires_at=null,
 available_at=clock_timestamp()+interval '30 seconds' where id=p_job;
 return true;
end $$;
revoke all on function public.a2_fail_analysis(uuid,uuid) from public,anon,authenticated;
grant execute on function public.a2_fail_analysis(uuid,uuid) to service_role;

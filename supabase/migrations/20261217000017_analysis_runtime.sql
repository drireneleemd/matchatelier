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
create function public.a2_yield_analysis(p_job uuid,p_token uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
 if not public.a2_finish_job(p_job,p_token,null,false) then raise exception 'job_stale_lease'; end if;
 -- A successful checkpoint is not a failed attempt; preserve the bounded failure count.
 update public.jobs set status='queued',attempt_count=attempt_count-1,available_at=clock_timestamp() where id=p_job;
 delete from public.job_attempts where job_id=p_job and attempt_no=(select attempt_count+1 from public.jobs where id=p_job) and status='succeeded';
end $$;
revoke all on function public.a2_reserve_analysis_cost(uuid,uuid,uuid,bigint) from public,anon,authenticated;
revoke all on function public.a2_checkpoint_analysis(uuid,uuid,text,jsonb,text,text) from public,anon,authenticated;
revoke all on function public.a2_yield_analysis(uuid,uuid) from public,anon,authenticated;
grant execute on function public.a2_reserve_analysis_cost(uuid,uuid,uuid,bigint) to service_role;
grant execute on function public.a2_checkpoint_analysis(uuid,uuid,text,jsonb,text,text) to service_role;
grant execute on function public.a2_yield_analysis(uuid,uuid) to service_role;

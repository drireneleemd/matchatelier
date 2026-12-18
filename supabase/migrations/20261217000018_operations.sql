-- Service-only operations: no raw content in recovery receipts or queue alarms.
alter table public.jobs add column transcription_attempt_limit integer not null default 3
 check(transcription_attempt_limit between 3 and 9);
create function public.a2_recover_job(p_job uuid,p_request uuid,p_action text,p_operator uuid,p_reason text)
returns text language plpgsql security definer set search_path='' as $$
declare j public.jobs; receipt public.audit_events; r public.usage_reservations; a public.audio_attempts; n integer;
begin
 if p_request is null or p_operator is null or p_action is null or p_action not in ('retry','release')
 or p_reason is null or p_reason !~ '^[a-z0-9_]{3,80}$' then raise exception 'recovery_invalid_input'; end if;
 select * into j from public.jobs where id=p_job for update;
 if not found or j.kind not in ('transcribe_audio','analyze_session')
 or (j.kind='analyze_session' and j.payload->>'version' is distinct from 'a2') then raise exception 'recovery_job_unavailable'; end if;
 select * into receipt from public.audit_events where id=p_request;
 if found then
  if receipt.event_type<>'a2_job_recovery' or receipt.entity_id is distinct from p_job
  or receipt.actor_id is distinct from p_operator or receipt.metadata->>'action' is distinct from p_action
  or receipt.metadata->>'reason' is distinct from p_reason then raise exception 'recovery_key_conflict'; end if;
  return receipt.metadata->>'result';
 end if;
 if j.status<>'failed' then raise exception 'recovery_requires_failed_job'; end if;
 perform 1 from public.sessions where id=j.session_id for update;
 if exists(select 1 from public.reports where session_id=j.session_id and status='delivered')
 or exists(select 1 from public.sessions where id=j.session_id and status='completed') then raise exception 'recovery_already_delivered'; end if;
 if not exists(select 1 from public.usage_reservations where session_id=j.session_id and owner_id=j.owner_id and status='reserved') then raise exception 'recovery_reservation_unavailable'; end if;
 if p_action='retry' then
  select count(*) into n from public.audit_events where entity_id=p_job and event_type='a2_job_recovery' and metadata->>'action'='retry';
  if n>=2 then raise exception 'recovery_retry_limit'; end if;
  if j.kind='transcribe_audio' then
   select * into a from public.audio_attempts where id=(j.payload->>'attemptId')::uuid and owner_id=j.owner_id and session_id=j.session_id;
   if not found or not a.selected or a.status<>'uploaded' or a.expires_at<=clock_timestamp()
   or exists(select 1 from public.audio_transcripts where attempt_id=a.id) then raise exception 'recovery_take_unavailable'; end if;
  elsif not exists(select 1 from public.analysis_inputs where job_id=p_job) then raise exception 'recovery_inputs_unavailable';
  end if;
  update public.jobs set status='queued',analysis_failure_count=0,
   transcription_attempt_limit=case when kind='transcribe_audio' then least(attempt_count+3,9) else transcription_attempt_limit end,
   lease_token=null,lease_expires_at=null,error_code=null,available_at=clock_timestamp() where id=p_job;
 else
  -- Release is terminal for the analysis session, never a refund of provider spend.
  if j.kind<>'analyze_session' then raise exception 'recovery_release_requires_analysis'; end if;
  perform 1 from public.jobs where session_id=j.session_id order by id for update;
  update public.job_attempts set status='failed',finished_at=clock_timestamp(),error_code='operator_cancelled'
   where status='running' and job_id in (select id from public.jobs where session_id=j.session_id);
  update public.jobs set status='cancelled',lease_token=null,lease_expires_at=null,error_code='operator_cancelled'
   where session_id=j.session_id and status in ('queued','running','failed');
  for r in select * from public.usage_reservations where session_id=j.session_id and owner_id=j.owner_id and status='reserved' order by id loop
   perform public.release_reservation(j.owner_id,r.id,'a2_operator_release');
  end loop;
  update public.sessions set status='failed' where id=j.session_id;
 end if;
 insert into public.audit_events(id,owner_id,actor_id,event_type,entity_type,entity_id,metadata)
 values(p_request,j.owner_id,p_operator,'a2_job_recovery','job',p_job,
 jsonb_build_object('action',p_action,'reason',p_reason,'previousAttempts',j.attempt_count,'result',p_action));
 return p_action;
end $$;
revoke all on function public.a2_recover_job(uuid,uuid,text,uuid,text) from public,anon,authenticated;
grant execute on function public.a2_recover_job(uuid,uuid,text,uuid,text) to service_role;

create function public.a2_queue_health()
returns jsonb language sql security definer set search_path='' as $$
 select jsonb_build_object(
 'overdue',count(*) filter(where status='queued' and available_at<clock_timestamp()-interval '15 minutes'),
 'expiredLeases',count(*) filter(where status='running' and lease_expires_at<clock_timestamp()-interval '5 minutes'),
 'failed',count(*) filter(where status='failed'),
 'monthlyHeldMicrousd',(select coalesce(sum(charged_microusd),0) from public.ai_cost_holds
 where month_start=date_trunc('month',clock_timestamp() at time zone 'UTC')::date))
 from public.jobs where kind='transcribe_audio' or (kind='analyze_session' and payload->>'version'='a2')
$$;
revoke all on function public.a2_queue_health() from public,anon,authenticated;
grant execute on function public.a2_queue_health() to service_role;

-- Transcription-only claim prevents a partial runner consuming analysis jobs.
create or replace function public.a2_claim_transcription(p_lease_seconds integer default 180)
returns setof public.jobs language plpgsql security definer set search_path=public as $$
declare j public.jobs;
begin
  if p_lease_seconds is null or p_lease_seconds not between 30 and 300 then raise exception 'job_invalid_lease'; end if;
  select * into j from public.jobs
    where kind='transcribe_audio'
      and ((status='queued' and available_at<=clock_timestamp())
        or (status='running' and lease_expires_at<=clock_timestamp()))
    order by available_at,created_at,id for update skip locked limit 1;
  if not found then return; end if;
  if j.status='running' then
    update public.job_attempts set status='failed',finished_at=clock_timestamp(),error_code='lease_expired'
      where job_id=j.id and attempt_no=j.attempt_count and status='running';
  end if;
  if j.attempt_count>=j.transcription_attempt_limit then
    update public.jobs set status='failed',error_code='job_attempts_exhausted',lease_token=null,lease_expires_at=null where id=j.id;
    return;
  end if;
  update public.jobs set status='running',attempt_count=attempt_count+1,
    lease_token=gen_random_uuid(),lease_expires_at=clock_timestamp()+make_interval(secs=>p_lease_seconds),error_code=null
    where id=j.id returning * into j;
  insert into public.job_attempts(owner_id,job_id,attempt_no,status) values(j.owner_id,j.id,j.attempt_count,'running');
  return next j;
end $$;

-- Transcription-only claim prevents a partial runner consuming analysis jobs.
create function public.a2_claim_transcription(p_lease_seconds integer default 180)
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
revoke all on function public.a2_claim_transcription(integer) from public,anon,authenticated;
grant execute on function public.a2_claim_transcription(integer) to service_role;
-- Validate selected take, reserve and authorize dispatch in one transaction.
create function public.a2_prepare_transcription_cost(p_job uuid,p_token uuid,p_ceiling bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare j public.jobs; a public.audio_attempts;
begin
 select * into j from public.jobs where id=p_job for update;
 if not found or j.kind<>'transcribe_audio' or j.status<>'running' or j.lease_token is distinct from p_token or j.lease_expires_at<=clock_timestamp() then return false; end if;
 perform 1 from public.recording_sessions where session_id=j.session_id for update;
 select * into a from public.audio_attempts where id=(j.payload->>'attemptId')::uuid and session_id=j.session_id and owner_id=j.owner_id;
 if not found or not a.selected or a.status<>'uploaded' or a.expires_at<=clock_timestamp() then raise exception 'transcription_take_unavailable'; end if;
 perform public.ai_reserve_cost(p_token,j.session_id,p_ceiling);
 return public.a2_dispatch_job_cost(p_job,p_token,p_token);
end $$;
revoke all on function public.a2_prepare_transcription_cost(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.a2_prepare_transcription_cost(uuid,uuid,bigint) to service_role;

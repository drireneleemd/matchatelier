create or replace function public.a2_finish_job(p_id uuid,p_token uuid,p_error text default null,p_retryable boolean default false)
returns boolean language plpgsql security definer set search_path=public as $$
declare j public.jobs; v_retry boolean;
begin
  select * into j from public.jobs where id=p_id for update;
  if not found or j.status<>'running' or j.lease_token is distinct from p_token
    or j.lease_expires_at<=clock_timestamp() then return false; end if;
  if p_error is not null and p_error !~ '^[a-z0-9_]{1,80}$' then raise exception 'job_invalid_error_code'; end if;
  v_retry:=p_error is not null and coalesce(p_retryable,false) and j.attempt_count<(case when j.kind='transcribe_audio' then j.transcription_attempt_limit else j.max_attempts end);
  update public.job_attempts set status=case when p_error is null then 'succeeded' else 'failed' end,
    error_code=p_error,finished_at=clock_timestamp() where job_id=j.id and attempt_no=j.attempt_count;
  update public.jobs set status=case when p_error is null then 'succeeded' when v_retry then 'queued' else 'failed' end,
    error_code=p_error,lease_token=null,lease_expires_at=null,
    available_at=clock_timestamp()+make_interval(secs=>case when v_retry then 30*j.attempt_count else 0 end)
    where id=j.id;
  return true;
end $$;


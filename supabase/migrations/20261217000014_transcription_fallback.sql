-- One fallback dispatch per lease; independent hold retains primary unknown cost.
alter table public.jobs add column transcription_fallback_lease uuid;
create function public.a2_prepare_transcription_fallback_cost(p_job uuid,p_token uuid,p_ceiling bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare j public.jobs; a public.audio_attempts; h uuid;
begin
 select * into j from public.jobs where id=p_job for update;
 if not found or j.kind<>'transcribe_audio' or j.status<>'running' or j.lease_token is distinct from p_token or j.lease_expires_at<=clock_timestamp() then return false; end if;
 if j.transcription_fallback_lease is not distinct from p_token then return false; end if;
 if not exists(select 1 from public.ai_cost_holds where id=p_token and dispatch_job_id=p_job
   and dispatch_lease_token=p_token and state in ('dispatched','settled')) then return false; end if;
 perform 1 from public.recording_sessions where session_id=j.session_id for update;
 select * into a from public.audio_attempts where id=(j.payload->>'attemptId')::uuid and session_id=j.session_id and owner_id=j.owner_id;
 if not found or not a.selected or a.status<>'uploaded' or a.expires_at<=clock_timestamp() then raise exception 'transcription_take_unavailable'; end if;
 h:=gen_random_uuid();
 perform public.ai_reserve_cost(h,j.session_id,p_ceiling);
 if not public.a2_dispatch_job_cost(p_job,p_token,h) then raise exception 'transcription_fallback_dispatch_failed'; end if;
 update public.jobs set transcription_fallback_lease=p_token where id=p_job;
 return true;
end $$;
revoke all on function public.a2_prepare_transcription_fallback_cost(uuid,uuid,bigint) from public,anon,authenticated;
grant execute on function public.a2_prepare_transcription_fallback_cost(uuid,uuid,bigint) to service_role;

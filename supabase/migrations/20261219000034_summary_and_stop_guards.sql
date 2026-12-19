
-- Enforce on privileged direct writes as well as RPC publication. Legacy contracts preserved.
create function public.v3_summary_allowed(p_session uuid,p_job uuid,p_owner uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.session_policy_snapshots p where p.session_id=p_session and p.owner_id=p_owner and p.paid_review)
 and exists(select 1 from public.jobs j where j.id=p_job and j.session_id=p_session and j.owner_id=p_owner and j.kind='analyze_session')
 and (select count(distinct answer_id) from public.analysis_inputs where job_id=p_job and session_id=p_session and owner_id=p_owner and nullif(trim(confirmed_text),'') is not null)>=5
$$;
revoke all on function public.v3_summary_allowed(uuid,uuid,uuid) from public,anon,authenticated;
grant execute on function public.v3_summary_allowed(uuid,uuid,uuid) to service_role;
create or replace function public.guard_v3_report_summary() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.summary is not null and exists(select 1 from public.session_policy_snapshots where session_id=new.session_id)
 and not public.v3_summary_allowed(new.session_id,new.job_id,new.owner_id) then raise exception 'paid_five_answers_required'; end if;
 return new;
end $$;
create or replace function public.guard_v3_summary_checkpoint() returns trigger language plpgsql security definer set search_path='' as $$
declare j public.jobs;
begin
 if tg_op in ('UPDATE','DELETE') then raise exception 'immutable_analysis_checkpoint'; end if;
 select * into j from public.jobs where id=new.job_id;
 if new.step='summary' and exists(select 1 from public.session_policy_snapshots where session_id=j.session_id)
 and not public.v3_summary_allowed(j.session_id,j.id,j.owner_id) then raise exception 'paid_five_answers_required'; end if;
 return new;
end $$;
drop trigger v3_summary_checkpoint on public.analysis_checkpoints;
create trigger v3_summary_checkpoint before insert or update or delete on public.analysis_checkpoints for each row execute function public.guard_v3_summary_checkpoint();
create or replace function public.stop_session_v3(p_session uuid) returns void
language plpgsql security definer set search_path='' as $$
declare s public.sessions; r public.recording_sessions;
begin
 if auth.uid() is null then raise exception 'auth_required'; end if;
 select * into s from public.sessions where id=p_session and owner_id=auth.uid() for update;
 if not found or not exists(select 1 from public.session_policy_snapshots where session_id=s.id and owner_id=auth.uid()) then raise exception 'session_unavailable'; end if;
 if s.status not in ('draft','in_progress') then return; end if;
 select * into r from public.recording_sessions where session_id=s.id for update;
 if not found then raise exception 'recording_unavailable'; end if;
 if r.active_attempt is not null then raise exception 'save_active_recording_first'; end if;
 update public.recording_sessions set end_reason=coalesce(end_reason,'user_stop'),captured_at=coalesce(captured_at,clock_timestamp()) where session_id=s.id;
 -- Zero answers consumes the free claim but never queues a provider call.
 if not exists(select 1 from public.audio_attempts where session_id=s.id and selected and status='uploaded') then
  update public.sessions set status='abandoned' where id=s.id;
 end if;
end $$;
revoke all on function public.stop_session_v3(uuid) from public,anon;
grant execute on function public.stop_session_v3(uuid) to authenticated;



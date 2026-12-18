-- Director policy: no historical rows rewritten.
alter table public.recording_sessions drop constraint recording_sessions_used_ms_check;
alter table public.recording_sessions add constraint recording_sessions_used_ms_check check(used_ms between 0 and 1800000);
create or replace function public.audio_begin(p_owner uuid,p_session uuid,p_answer uuid,p_mime text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.recording_sessions; a public.audio_attempts; n timestamptz:=clock_timestamp();
begin
 select * into r from public.recording_sessions where session_id=p_session and owner_id=p_owner for update;
 if not found or r.end_reason is not null then raise exception 'Recording unavailable'; end if;
 if not exists(select 1 from public.sessions where id=p_session and owner_id=p_owner and status in ('draft','in_progress')) then raise exception 'Session unavailable'; end if;
 if r.active_attempt is not null then raise exception 'Another recording is active; recover it first'; end if;
 if not exists(select 1 from public.answers where id=p_answer and session_id=p_session and owner_id=p_owner and position<=6) then raise exception 'Answer unavailable'; end if;
 if r.used_ms>=1800000 then raise exception 'Recording time exhausted'; end if;
 insert into public.audio_attempts(owner_id,session_id,answer_id,object_path,mime,started_at)
 values(p_owner,p_session,p_answer,p_owner::text||'/'||p_session::text||'/'||gen_random_uuid()::text,p_mime,n) returning * into a;
 update public.recording_sessions set active_attempt=a.id where session_id=p_session;
 return jsonb_build_object('attemptId',a.id,'remainingMs',1800000-r.used_ms);
end $$;
create or replace function public.audio_finalize(p_owner uuid,p_attempt uuid,p_measured_ms bigint,p_digest text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.audio_attempts; r public.recording_sessions; count_answers integer; uploaded timestamptz; charged bigint; target integer;
begin
 select * into a from public.audio_attempts where id=p_attempt and owner_id=p_owner;
 if not found then raise exception 'Recording unavailable'; end if;
 select * into r from public.recording_sessions where session_id=a.session_id for update;
 select * into a from public.audio_attempts where id=p_attempt for update;
 if a.status='uploaded' then
   if a.duration_ms is distinct from p_measured_ms or a.media_sha256 is distinct from p_digest then raise exception 'Inspection mismatch'; end if;
   return jsonb_build_object('usedMs',r.used_ms,'ended',r.end_reason is not null);
 end if;
 if p_measured_ms is null or p_measured_ms<=0 or p_measured_ms>1802000 or p_digest is null or p_digest !~ '^[a-f0-9]{64}$' then raise exception 'Invalid media inspection'; end if;
 if r.active_attempt is distinct from a.id then raise exception 'Attempt is not active'; end if;
 if a.status<>'stopped' or a.expires_at<=clock_timestamp() then raise exception 'Recording unavailable'; end if;
 select created_at into uploaded from storage.objects where bucket_id='interview-audio' and name=a.object_path;
 if uploaded is null or uploaded+interval '7 days'<=clock_timestamp() then raise exception 'Upload missing or expired'; end if;
 charged:=least(p_measured_ms,1800000-r.used_ms);
 update public.recording_sessions set used_ms=used_ms+charged,active_attempt=null,
 end_reason=case when used_ms+charged>=1800000 then 'time_cap' else end_reason end,
 captured_at=case when used_ms+charged>=1800000 then clock_timestamp() else captured_at end
 where session_id=a.session_id returning * into r;
 update public.audio_attempts set selected=false where session_id=a.session_id and answer_id=a.answer_id;
 update public.audio_attempts set status='uploaded',selected=true,uploaded_at=uploaded,
 duration_ms=p_measured_ms,media_sha256=p_digest,charged_ms=charged,
 expires_at=uploaded+interval '7 days' where id=a.id;
 select count(distinct answer_id) into count_answers from public.audio_attempts where session_id=a.session_id and selected and status='uploaded';
 select coalesce(question_count,6) into target from public.sessions where id=a.session_id and owner_id=p_owner;
 if count_answers>=target then
 update public.recording_sessions set end_reason=coalesce(end_reason,'question_cap'),captured_at=coalesce(captured_at,clock_timestamp()) where session_id=a.session_id;
 end if;
 return jsonb_build_object('usedMs',r.used_ms,'ended',r.end_reason is not null or count_answers>=target);
end $$;
create or replace function public.a2_publish_analysis(p_job uuid,p_token uuid,p_report jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare j public.jobs; s public.sessions; r public.usage_reservations; rid uuid; n integer; item jsonb; aid uuid; rev uuid; owner uuid;
begin
 select owner_id into owner from public.jobs where id=p_job;
 if not found then raise exception 'analysis_job_unavailable'; end if;
 -- Same owner lock as reserve/release before touching the usage ledger.
 perform pg_advisory_xact_lock(hashtextextended(owner::text,0));
 select * into j from public.jobs where id=p_job for update;
 if j.kind<>'analyze_session' or j.payload->>'version' is distinct from 'a2' then raise exception 'analysis_wrong_job'; end if;
 if j.status='succeeded' then
 select id into rid from public.reports where job_id=j.id and publication_token=p_token;
 if found then return rid; end if;
 raise exception 'job_stale_lease';
 end if;
 if j.status<>'running' or j.lease_token is distinct from p_token or j.lease_expires_at<=clock_timestamp() then raise exception 'job_stale_lease'; end if;
 select * into s from public.sessions where id=j.session_id and owner_id=j.owner_id for update;
 if not found or s.status not in ('submitted','analyzing') then raise exception 'analysis_session_locked'; end if;
 select count(*) into n from public.analysis_inputs where job_id=j.id and owner_id=j.owner_id;
 if n not between 1 and 6 or jsonb_typeof(p_report) is distinct from 'object'
 or jsonb_typeof(p_report->'answers') is distinct from 'array' then raise exception 'analysis_invalid_report'; end if;
 if jsonb_array_length(p_report->'answers')<>n
 or (n>=5 and (jsonb_typeof(p_report->'summary') is distinct from 'object' or jsonb_typeof(p_report->'summary'->'scores') is distinct from 'object'))
 or (n<5 and p_report->'summary' is distinct from 'null'::jsonb)
 or p_report->>'language' is distinct from j.payload->>'language'
 or coalesce(length(p_report->>'provider'),0)=0 or coalesce(length(p_report->>'model'),0)=0 then raise exception 'analysis_invalid_report'; end if;
 if exists(select 1 from jsonb_array_elements(p_report->'answers') x
 where jsonb_typeof(x->'feedback') is distinct from 'object' or jsonb_typeof(x->'feedback'->'scores') is distinct from 'object'
 or not exists(select 1 from public.analysis_inputs i where i.job_id=j.id and i.answer_id::text=x->>'answerId')) then raise exception 'analysis_invalid_answers'; end if;
 if (select count(distinct x->>'answerId') from jsonb_array_elements(p_report->'answers') x)<>n then raise exception 'analysis_duplicate_answers'; end if;
 if (select count(*) from public.usage_reservations where session_id=s.id and owner_id=j.owner_id and status='reserved')<>1 then raise exception 'analysis_reservation_required'; end if;
 select * into r from public.usage_reservations where session_id=s.id and owner_id=j.owner_id and status='reserved' for update;
 if r.credit_version=2 and n>r.reserved_credits then raise exception 'analysis_credit_mismatch'; end if;
 if not exists(select 1 from public.job_attempts where job_id=j.id and attempt_no=j.attempt_count and status='running') then raise exception 'analysis_attempt_required'; end if;
 insert into public.reports(owner_id,session_id,job_id,status,language,provider,model,prompt_version,rubric_version,schema_version,summary,publication_token)
 values(j.owner_id,s.id,j.id,'delivered',p_report->>'language',p_report->>'provider',p_report->>'model','feedback-v1','rubric-v1','feedback-schema-v1',nullif(p_report->'summary','null'::jsonb),p_token)
 returning id into rid;
 for item in select value from jsonb_array_elements(p_report->'answers') loop
 aid:=(item->>'answerId')::uuid;
 -- Preserve the exact confirmed input as an immutable answer revision for report provenance.
 insert into public.answer_revisions(owner_id,answer_id,revision_no,body)
 select j.owner_id,aid,coalesce((select max(revision_no) from public.answer_revisions where answer_id=aid),0)+1,i.confirmed_text
 from public.analysis_inputs i where i.job_id=j.id and i.answer_id=aid returning id into rev;
 insert into public.answer_feedback(owner_id,report_id,answer_id,answer_revision_id,feedback)
 values(j.owner_id,rid,aid,rev,item->'feedback');
 end loop;
 if r.credit_version=2 and r.reserved_credits>n then
 insert into public.usage_ledger(owner_id,grant_id,reservation_id,entry_type,quantity,unit,reason) values(j.owner_id,r.grant_id,r.id,'release',r.reserved_credits-n,'question_credit','unreached_questions');
 end if;
 insert into public.usage_ledger(owner_id,grant_id,reservation_id,entry_type,quantity,unit) values(j.owner_id,r.grant_id,r.id,'settle',0,'question_credit');
 update public.usage_reservations set status='settled',settled_credits=case when r.credit_version=1 then 6 else n end,settled_at=clock_timestamp() where id=r.id;
 update public.sessions set status='completed',completed_at=clock_timestamp() where id=s.id;
 update public.job_attempts set status='succeeded',finished_at=clock_timestamp() where job_id=j.id and attempt_no=j.attempt_count;
 update public.jobs set status='succeeded',lease_token=null,lease_expires_at=null,error_code=null where id=j.id;
 return rid;
end $$;

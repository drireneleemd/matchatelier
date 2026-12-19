-- Session v3 runtime. Additive; no legacy balances, grants or queued jobs rewritten.
alter table public.recording_sessions drop constraint recording_sessions_end_reason_check;
alter table public.recording_sessions add constraint recording_sessions_end_reason_check check(end_reason in ('time_cap','question_cap','user_stop'));

create function public.session_v3_access() returns jsonb
language plpgsql security definer set search_path='' as $$
declare owner uuid:=auth.uid(); paid boolean; used boolean;
begin
 if owner is null then raise exception 'auth_required'; end if;
 select exists(select 1 from public.paid_review_entitlements where owner_id=owner and revoked_at is null and starts_at<=now() and expires_at>now()) into paid;
 select exists(select 1 from public.free_session_claims where owner_id=owner)
 or exists(select 1 from public.sessions where owner_id=owner and started_at is not null and not exists(select 1 from public.session_policy_snapshots where session_id=sessions.id)) into used;
 return jsonb_build_object('paid',paid,'available',paid or not used,'freeUsed',used);
end $$;
revoke all on function public.session_v3_access() from public,anon;
grant execute on function public.session_v3_access() to authenticated;

create function public.append_session_question(p_session uuid,p_after integer) returns public.answers
language plpgsql security definer set search_path='' as $$
declare s public.sessions; r public.recording_sessions; a public.answers; q uuid; spec text; lastpos integer;
begin
 if auth.uid() is null then raise exception 'auth_required'; end if;
 select * into s from public.sessions where id=p_session and owner_id=auth.uid() for update;
 if not found or not exists(select 1 from public.session_policy_snapshots where session_id=s.id) then raise exception 'session_unavailable'; end if;
 if s.status not in ('draft','in_progress') then raise exception 'session_locked'; end if;
 select * into r from public.recording_sessions where session_id=s.id for update;
 if r.end_reason is not null or r.active_attempt is not null or r.used_ms>=1800000 then raise exception 'recording_locked'; end if;
 select * into a from public.answers where session_id=s.id and position=p_after+1;
 if found then return a; end if;
 select coalesce(max(position),0) into lastpos from public.answers where session_id=s.id;
 if p_after is null or p_after<>lastpos then raise exception 'question_position_conflict'; end if;
 if lastpos>0 and not exists(select 1 from public.audio_attempts x join public.answers ans on ans.id=x.answer_id where ans.session_id=s.id and ans.position=lastpos and x.selected and x.status='uploaded') then raise exception 'save_current_answer_first'; end if;
 select lower(trim(specialty)) into spec from public.profiles where id=s.owner_id;
 -- Least-used category first; avoid repeated questions until the eligible bank is exhausted.
 select v.id into q from public.question_versions v
 where v.is_active and v.bank_source='director' and (v.specialty_filter is null or v.specialty_filter=spec)
 order by (select count(*) from public.answers x join public.question_versions y on y.id=x.question_version_id where x.session_id=s.id and y.slug=v.slug),
 (select count(*) from public.answers x where x.session_id=s.id and x.question_category=v.category),
 md5(s.id::text||lastpos::text||v.slug),v.id limit 1;
 if q is null then raise exception 'question_bank_incomplete'; end if;
 insert into public.answers(owner_id,session_id,question_version_id,position) values(s.owner_id,s.id,q,lastpos+1) returning * into a;
 return a;
end $$;
revoke all on function public.append_session_question(uuid,integer) from public,anon;
grant execute on function public.append_session_question(uuid,integer) to authenticated;

create function public.start_session_v3(p_key text) returns public.sessions
language plpgsql security definer set search_path='' as $$
declare owner uuid:=auth.uid(); s public.sessions; access jsonb;
begin
 if owner is null then raise exception 'auth_required'; end if;
 if coalesce(length(trim(p_key)),0) not between 1 and 200 then raise exception 'invalid_session_key'; end if;
 perform pg_advisory_xact_lock(hashtextextended(owner::text,0));
 select * into s from public.sessions where owner_id=owner and idempotency_key=p_key;
 if found then return s; end if;
 select * into s from public.sessions where owner_id=owner and status in ('draft','in_progress') order by created_at desc limit 1;
 if found then return s; end if;
 access:=public.session_v3_access();
 if not (access->>'available')::boolean then raise exception 'free_session_used_upgrade_required'; end if;
 -- Retain invitation gate. A grant permits pilot access, never paid review.
 if not exists(select 1 from public.grants where owner_id=owner and status='active' and starts_at<=now() and (expires_at is null or expires_at>now())) and not (access->>'paid')::boolean then raise exception 'pilot_invitation_required'; end if;
 insert into public.sessions(owner_id,status,question_count,idempotency_key,started_at) values(owner,'in_progress',null,p_key,clock_timestamp()) returning * into s;
 insert into public.session_policy_snapshots(session_id,owner_id,paid_review) values(s.id,owner,(access->>'paid')::boolean);
 if not (access->>'paid')::boolean then insert into public.free_session_claims(owner_id,session_id) values(owner,s.id); end if;
 insert into public.recording_sessions(session_id,owner_id,consent_version) values(s.id,owner,'pending');
 perform public.append_session_question(s.id,0);
 return s;
end $$;
revoke all on function public.start_session_v3(text) from public,anon;
grant execute on function public.start_session_v3(text) to authenticated;

create function public.stop_session_v3(p_session uuid) returns void
language plpgsql security definer set search_path='' as $$
declare s public.sessions; r public.recording_sessions;
begin
 if auth.uid() is null then raise exception 'auth_required'; end if;
 select * into s from public.sessions where id=p_session and owner_id=auth.uid() for update;
 if not found then raise exception 'session_unavailable'; end if;
 if s.status not in ('draft','in_progress') then return; end if;
 select * into r from public.recording_sessions where session_id=s.id for update;
 if r.active_attempt is not null then raise exception 'save_active_recording_first'; end if;
 update public.recording_sessions set end_reason=coalesce(end_reason,'user_stop'),captured_at=coalesce(captured_at,clock_timestamp()) where session_id=s.id;
 -- Zero answers consumes the free claim but never queues a provider call.
 if not exists(select 1 from public.audio_attempts where session_id=s.id and selected and status='uploaded') then
  update public.sessions set status='abandoned' where id=s.id;
 end if;
end $$;
revoke all on function public.stop_session_v3(uuid) from public,anon;
grant execute on function public.stop_session_v3(uuid) to authenticated;

create or replace function public.audio_begin(p_owner uuid,p_session uuid,p_answer uuid,p_mime text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.recording_sessions; a public.audio_attempts; n timestamptz:=clock_timestamp();
begin
 select * into r from public.recording_sessions where session_id=p_session and owner_id=p_owner for update;
 if not found or r.end_reason is not null then raise exception 'Recording unavailable'; end if;
 if not exists(select 1 from public.sessions where id=p_session and owner_id=p_owner and status in ('draft','in_progress')) then raise exception 'Session unavailable'; end if;
 if r.active_attempt is not null then raise exception 'Another recording is active; recover it first'; end if;
 if not exists(select 1 from public.answers where id=p_answer and session_id=p_session and owner_id=p_owner and (position<=6 or exists(select 1 from public.session_policy_snapshots where session_id=p_session))) then raise exception 'Answer unavailable'; end if;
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
 select case when exists(select 1 from public.session_policy_snapshots where session_id=a.session_id) then null else coalesce(question_count,6) end into target from public.sessions where id=a.session_id and owner_id=p_owner;
 if count_answers>=target then
 update public.recording_sessions set end_reason=coalesce(end_reason,'question_cap'),captured_at=coalesce(captured_at,clock_timestamp()) where session_id=a.session_id;
 end if;
 return jsonb_build_object('usedMs',r.used_ms,'ended',r.end_reason is not null or count_answers>=target);
end $$;

create or replace function public.a2_request_analysis(p_session uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare s public.sessions; r public.recording_sessions; j uuid; n integer; confirmed integer; lang text; v3 boolean;
begin
 if auth.uid() is null then raise exception 'analysis_auth_required'; end if;
 select * into s from public.sessions where id=p_session and owner_id=auth.uid() for update;
 if not found then raise exception 'analysis_session_unavailable'; end if;
 select id into j from public.jobs where session_id=p_session and owner_id=auth.uid()
  and kind='analyze_session' and idempotency_key='analyze-session:'||p_session::text||':a2';
 if found then return j; end if;
 select exists(select 1 from public.session_policy_snapshots where session_id=s.id) into v3;
 if s.status not in ('draft','in_progress') then raise exception 'analysis_session_locked'; end if;
 select * into r from public.recording_sessions where session_id=p_session and owner_id=auth.uid() for update;
 if not found or r.end_reason is null or r.active_attempt is not null then raise exception 'analysis_recording_incomplete'; end if;
 perform 1 from public.audio_attempts where session_id=p_session and selected order by id for update;
 perform 1 from public.audio_transcripts where session_id=p_session order by id for update;
 select count(*) into n from public.audio_attempts where session_id=p_session and selected and status='uploaded';
 select count(*) into confirmed from public.audio_attempts a join public.audio_transcripts t on t.attempt_id=a.id
 where a.session_id=p_session and a.selected and a.status='uploaded' and a.expires_at>clock_timestamp()
 and t.confirmed_at is not null and nullif(trim(t.confirmed_text),'') is not null;
 if (n<1 or (not v3 and n>6)) or confirmed<>n then raise exception 'analysis_confirmation_required'; end if;
 if not v3 and not exists(select 1 from public.usage_reservations where session_id=p_session and owner_id=auth.uid() and status='reserved') then raise exception 'analysis_reservation_required'; end if;
 select feedback_language into lang from public.profiles where id=auth.uid();
 j:=public.a2_enqueue_job(p_session,'analyze_session','analyze-session:'||p_session::text||':a2',
 jsonb_build_object('version','a2','language',coalesce(lang,'en')));
 insert into public.analysis_inputs(job_id,owner_id,session_id,answer_id,transcript_id,transcript_revision,position,question_en,confirmed_text,raw_text,duration_ms)
 select j,s.owner_id,p_session,a.answer_id,t.id,t.revision,ans.position,q.prompt_en,t.confirmed_text,t.raw_text,a.duration_ms
 from public.audio_attempts a join public.audio_transcripts t on t.attempt_id=a.id
 join public.answers ans on ans.id=a.answer_id and ans.session_id=p_session
 join public.question_versions q on q.id=ans.question_version_id
 where a.session_id=p_session and a.selected and a.status='uploaded';
 get diagnostics confirmed=row_count;
 if confirmed<>n then raise exception 'analysis_snapshot_incomplete'; end if;
 update public.sessions set status='submitted',submitted_at=clock_timestamp() where id=p_session;
 return j;
end $$;
revoke all on function public.a2_request_analysis(uuid) from public,anon;
grant execute on function public.a2_request_analysis(uuid) to authenticated;


create or replace function public.a2_publish_analysis(p_job uuid,p_token uuid,p_report jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare j public.jobs; s public.sessions; r public.usage_reservations; rid uuid; n integer; item jsonb; aid uuid; rev uuid; owner uuid; v3 boolean; allowed boolean;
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
 select exists(select 1 from public.session_policy_snapshots where session_id=s.id) into v3;
 select coalesce((select paid_review from public.session_policy_snapshots where session_id=s.id),true) into allowed;
 select count(*) into n from public.analysis_inputs where job_id=j.id and owner_id=j.owner_id;
 if (n<1 or (not v3 and n>6)) or jsonb_typeof(p_report) is distinct from 'object'
 or jsonb_typeof(p_report->'answers') is distinct from 'array' then raise exception 'analysis_invalid_report'; end if;
 if jsonb_array_length(p_report->'answers')<>n
 or (n>=5 and allowed and (jsonb_typeof(p_report->'summary') is distinct from 'object' or jsonb_typeof(p_report->'summary'->'scores') is distinct from 'object'))
 or ((n<5 or not allowed) and p_report->'summary' is distinct from 'null'::jsonb)
 or p_report->>'language' is distinct from j.payload->>'language'
 or coalesce(length(p_report->>'provider'),0)=0 or coalesce(length(p_report->>'model'),0)=0 then raise exception 'analysis_invalid_report'; end if;
 if exists(select 1 from jsonb_array_elements(p_report->'answers') x
 where jsonb_typeof(x->'feedback') is distinct from 'object' or jsonb_typeof(x->'feedback'->'scores') is distinct from 'object'
 or not exists(select 1 from public.analysis_inputs i where i.job_id=j.id and i.answer_id::text=x->>'answerId')) then raise exception 'analysis_invalid_answers'; end if;
 if (select count(distinct x->>'answerId') from jsonb_array_elements(p_report->'answers') x)<>n then raise exception 'analysis_duplicate_answers'; end if;
 if not v3 then
 if (select count(*) from public.usage_reservations where session_id=s.id and owner_id=j.owner_id and status='reserved')<>1 then raise exception 'analysis_reservation_required'; end if;
 select * into r from public.usage_reservations where session_id=s.id and owner_id=j.owner_id and status='reserved' for update;
 if r.credit_version=2 and n>r.reserved_credits then raise exception 'analysis_credit_mismatch'; end if;
 end if;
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
 if not v3 then
 if r.credit_version=2 and r.reserved_credits>n then
 insert into public.usage_ledger(owner_id,grant_id,reservation_id,entry_type,quantity,unit,reason) values(j.owner_id,r.grant_id,r.id,'release',r.reserved_credits-n,'question_credit','unreached_questions');
 end if;
 insert into public.usage_ledger(owner_id,grant_id,reservation_id,entry_type,quantity,unit) values(j.owner_id,r.grant_id,r.id,'settle',0,'question_credit');
 update public.usage_reservations set status='settled',settled_credits=case when r.credit_version=1 then 6 else n end,settled_at=clock_timestamp() where id=r.id;
 end if;
 update public.sessions set status='completed',completed_at=clock_timestamp() where id=s.id;
 update public.job_attempts set status='succeeded',finished_at=clock_timestamp() where job_id=j.id and attempt_no=j.attempt_count;
 update public.jobs set status='succeeded',lease_token=null,lease_expires_at=null,error_code=null where id=j.id;
 return rid;
end $$;

-- Enforce the paid lock even for a privileged writer bypassing publication.
create function public.guard_v3_report_summary() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.summary is not null and exists(select 1 from public.session_policy_snapshots where session_id=new.session_id and not paid_review) then raise exception 'paid_review_required'; end if;
 return new;
end $$;
create trigger v3_report_summary before insert or update on public.reports for each row execute function public.guard_v3_report_summary();

-- Old start endpoints cannot create additional legacy sessions after a v3 claim.
-- Existing sessions remain resumable and old jobs retain their contract.
create function public.guard_v3_legacy_start() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.free_session_claims where owner_id=new.owner_id) then raise exception 'use_session_v3_start'; end if;
 return new;
end $$;
-- Applied to legacy RPC via explicit guard in the next compatibility checkpoint, not session insert:
-- session insert is also used by the authorized paid v3 Start.

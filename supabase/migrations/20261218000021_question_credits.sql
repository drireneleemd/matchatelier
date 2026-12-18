-- Additive units: historical ledger quantities/IDs/timestamps are never rewritten.
alter table public.grants add column question_credits bigint generated always as (session_allowance::bigint*6) stored;
alter table public.usage_reservations add column reserved_credits integer not null default 6 check(reserved_credits between 1 and 6);
alter table public.usage_reservations add column settled_credits integer check(settled_credits between 0 and reserved_credits);
alter table public.usage_reservations add column credit_version integer not null default 1 check(credit_version in (1,2));
alter table public.usage_ledger add column unit text not null default 'session' check(unit in ('session','question_credit'));
alter table public.reports alter column summary drop not null;
update public.usage_reservations set settled_credits=6 where status='settled';
insert into public.audit_events(owner_id,event_type,entity_type,entity_id,metadata)
select owner_id,'question_credit_conversion','grant',id,jsonb_build_object('version',2,'legacy_sessions',session_allowance,'question_credits',question_credits) from public.grants;
create or replace function public.reserve_full_session(p_owner_id uuid,p_idempotency_key text,p_session_id uuid default null)
returns public.usage_reservations language plpgsql security definer set search_path='' as $$
declare r public.usage_reservations; g public.grants; n integer:=6;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text,0));
 if p_session_id is not null then
 select question_count into n from public.sessions where id=p_session_id and owner_id=p_owner_id;
 if not found or n is null or n not between 1 and 6 then raise exception 'invalid_question_count'; end if;
 end if;
 select * into r from public.usage_reservations where owner_id=p_owner_id and idempotency_key=p_idempotency_key;
 if found then
 if r.session_id is distinct from p_session_id or (r.credit_version=2 and r.reserved_credits<>n) then raise exception 'idempotency_conflict'; end if;
 return r;
 end if;
 select x.* into g from public.grants x where x.owner_id=p_owner_id and x.status='active' and x.starts_at<=now() and (x.expires_at is null or x.expires_at>now())
 and x.question_credits + coalesce((select sum(l.quantity::bigint*case when l.unit='session' then 6 else 1 end) from public.usage_ledger l where l.grant_id=x.id),0)>=n
 order by x.expires_at nulls last,x.starts_at,x.created_at,x.id for update of x limit 1;
 if not found then raise exception 'insufficient_allowance'; end if;
 insert into public.usage_reservations(owner_id,grant_id,session_id,idempotency_key,reserved_credits,credit_version)
 values(p_owner_id,g.id,p_session_id,p_idempotency_key,n,2) returning * into r;
 insert into public.usage_ledger(owner_id,grant_id,reservation_id,entry_type,quantity,unit) values(p_owner_id,g.id,r.id,'reserve',-n,'question_credit');
 return r;
end $$;
create or replace function public.release_reservation(p_owner_id uuid,p_reservation_id uuid,p_reason text default null)
returns public.usage_reservations language plpgsql security definer set search_path='' as $$
declare r public.usage_reservations;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text,0));
 select * into r from public.usage_reservations where id=p_reservation_id and owner_id=p_owner_id for update;
 if not found then raise exception 'reservation_not_found'; end if;
 if r.status='released' then return r; end if;
 if r.status<>'reserved' then raise exception 'invalid_reservation_transition'; end if;
 if exists(select 1 from public.jobs where session_id=r.session_id and kind='analyze_session' and status in ('queued','running','succeeded')) then raise exception 'analysis_session_locked'; end if;
 update public.usage_reservations set status='released' where id=r.id returning * into r;
 insert into public.usage_ledger(owner_id,grant_id,reservation_id,entry_type,quantity,unit,reason)
 values(p_owner_id,r.grant_id,r.id,'release',case when r.credit_version=1 then 1 else r.reserved_credits end,case when r.credit_version=1 then 'session' else 'question_credit' end,p_reason);
 return r;
end $$;
create function public.start_credit_session(p_key text,p_questions uuid[])
returns public.sessions language plpgsql security definer set search_path='' as $$
declare s public.sessions; n integer:=cardinality(p_questions); owner uuid:=auth.uid();
begin
 if owner is null then raise exception 'auth_required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(owner::text,0));
 if n is null or n not between 1 and 6 or coalesce(length(trim(p_key)),0) not between 1 and 200 then raise exception 'invalid_question_count'; end if;
 select * into s from public.sessions where owner_id=owner and idempotency_key=p_key;
 if found then
 if s.question_count<>n then raise exception 'idempotency_conflict'; end if;
 return s;
 end if;
 select * into s from public.sessions where owner_id=owner and status in ('draft','in_progress') order by created_at desc limit 1;
 if found then return s; end if;
 if (select count(distinct id) from public.question_versions where id=any(p_questions) and is_active)<>n then raise exception 'invalid_questions'; end if;
 insert into public.sessions(owner_id,status,question_count,idempotency_key,started_at) values(owner,'in_progress',n,p_key,clock_timestamp()) returning * into s;
 insert into public.answers(owner_id,session_id,question_version_id,position) select owner,s.id,q,ord from unnest(p_questions) with ordinality x(q,ord);
 perform public.reserve_full_session(owner,'full-session:'||s.id::text,s.id);
 return s;
end $$;
revoke all on function public.start_credit_session(text,uuid[]) from public,anon;
grant execute on function public.start_credit_session(text,uuid[]) to authenticated;
create function public.abandon_credit_session(p_session uuid)
returns public.sessions language plpgsql security definer set search_path='' as $$
declare s public.sessions; r public.usage_reservations; owner uuid:=auth.uid();
begin
 if owner is null then raise exception 'auth_required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(owner::text,0));
 select * into s from public.sessions where id=p_session and owner_id=owner for update;
 if not found then raise exception 'session_not_found'; end if;
 if s.status='abandoned' then return s; end if;
 if s.status not in ('draft','in_progress') then raise exception 'analysis_session_locked'; end if;
 select * into r from public.usage_reservations where session_id=s.id and owner_id=owner and status='reserved' for update;
 if found then perform public.release_reservation(owner,r.id,'session_abandoned'); end if;
 update public.sessions set status='abandoned' where id=s.id returning * into s;
 return s;
end $$;
revoke all on function public.abandon_credit_session(uuid) from public,anon;
grant execute on function public.abandon_credit_session(uuid) to authenticated;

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
 or (n=6 and (jsonb_typeof(p_report->'summary') is distinct from 'object' or jsonb_typeof(p_report->'summary'->'scores') is distinct from 'object'))
 or (n<6 and p_report->'summary' is distinct from 'null'::jsonb)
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
revoke all on function public.a2_publish_analysis(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.a2_publish_analysis(uuid,uuid,jsonb) to service_role;

-- Selected length ends recording; 24-minute cap unchanged.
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
 if p_measured_ms is null or p_measured_ms<=0 or p_measured_ms>1442000 or p_digest is null or p_digest !~ '^[a-f0-9]{64}$' then raise exception 'Invalid media inspection'; end if;
 if r.active_attempt is distinct from a.id then raise exception 'Attempt is not active'; end if;
 if a.status<>'stopped' or a.expires_at<=clock_timestamp() then raise exception 'Recording unavailable'; end if;
 select created_at into uploaded from storage.objects where bucket_id='interview-audio' and name=a.object_path;
 if uploaded is null or uploaded+interval '7 days'<=clock_timestamp() then raise exception 'Upload missing or expired'; end if;
 charged:=least(p_measured_ms,1440000-r.used_ms);
 update public.recording_sessions set used_ms=used_ms+charged,active_attempt=null,
 end_reason=case when used_ms+charged>=1440000 then 'time_cap' else end_reason end,
 captured_at=case when used_ms+charged>=1440000 then clock_timestamp() else captured_at end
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

-- Generic settlement cannot bypass delivery for v2 reservations.
create or replace function public.settle_reservation(p_owner_id uuid,p_reservation_id uuid)
returns public.usage_reservations language plpgsql security definer set search_path='' as $$
declare r public.usage_reservations;
begin
 perform pg_advisory_xact_lock(hashtextextended(p_owner_id::text,0));
 select * into r from public.usage_reservations where id=p_reservation_id and owner_id=p_owner_id for update;
 if not found then raise exception 'reservation_not_found'; end if;
 if r.status='settled' then return r; end if;
 if r.credit_version=2 then raise exception 'delivery_settlement_required'; end if;
 if r.status<>'reserved' then raise exception 'invalid_reservation_transition'; end if;
 update public.usage_reservations set status='settled',settled_credits=6,settled_at=now() where id=r.id returning * into r;
 insert into public.usage_ledger(owner_id,grant_id,reservation_id,entry_type,quantity) values(p_owner_id,r.grant_id,r.id,'settle',0);
 return r;
end $$;

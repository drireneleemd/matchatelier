-- Publication is delivery: report, all answer feedback, job receipt and allowance settle
-- are committed together. Response loss may replay ONLY the publishing lease.
alter table public.reports add column publication_token uuid;
alter table public.reports add column status text not null default 'delivered' check(status='delivered');
alter table public.reports add column language text not null default 'en' check(language in ('en','zh-Hant'));
alter table public.reports add column prompt_version text not null default 'feedback-v1';
alter table public.reports add column rubric_version text not null default 'rubric-v1';
alter table public.reports add column schema_version text not null default 'feedback-schema-v1';
alter table public.reports add column job_id uuid references public.jobs(id);
alter table public.answer_feedback add column answer_revision_id uuid references public.answer_revisions(id);
create unique index reports_a2_one_per_job on public.reports(job_id) where publication_token is not null;
create unique index usage_one_a2_settlement on public.usage_ledger(reservation_id) where entry_type='settle';

create function public.a2_publish_analysis(p_job uuid,p_token uuid,p_report jsonb)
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
 or jsonb_typeof(p_report->'summary') is distinct from 'object'
 or jsonb_typeof(p_report->'summary'->'scores') is distinct from 'object'
 or p_report->>'language' is distinct from j.payload->>'language'
 or coalesce(length(p_report->>'provider'),0)=0 or coalesce(length(p_report->>'model'),0)=0 then raise exception 'analysis_invalid_report'; end if;
 if exists(select 1 from jsonb_array_elements(p_report->'answers') x
 where jsonb_typeof(x->'feedback') is distinct from 'object' or jsonb_typeof(x->'feedback'->'scores') is distinct from 'object'
 or not exists(select 1 from public.analysis_inputs i where i.job_id=j.id and i.answer_id::text=x->>'answerId')) then raise exception 'analysis_invalid_answers'; end if;
 if (select count(distinct x->>'answerId') from jsonb_array_elements(p_report->'answers') x)<>n then raise exception 'analysis_duplicate_answers'; end if;
 if (select count(*) from public.usage_reservations where session_id=s.id and owner_id=j.owner_id and status='reserved')<>1 then raise exception 'analysis_reservation_required'; end if;
 select * into r from public.usage_reservations where session_id=s.id and owner_id=j.owner_id and status='reserved' for update;
 if not exists(select 1 from public.job_attempts where job_id=j.id and attempt_no=j.attempt_count and status='running') then raise exception 'analysis_attempt_required'; end if;
 insert into public.reports(owner_id,session_id,job_id,status,language,provider,model,prompt_version,rubric_version,schema_version,summary,publication_token)
 values(j.owner_id,s.id,j.id,'delivered',p_report->>'language',p_report->>'provider',p_report->>'model','feedback-v1','rubric-v1','feedback-schema-v1',p_report->'summary',p_token)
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
 insert into public.usage_ledger(owner_id,grant_id,reservation_id,session_id,entry_type,quantity,idempotency_key)
 values(j.owner_id,r.grant_id,r.id,s.id,'settle',0,'settle:'||r.id);
 update public.usage_reservations set status='settled' where id=r.id;
 update public.sessions set status='completed',completed_at=clock_timestamp() where id=s.id;
 update public.job_attempts set status='succeeded',finished_at=clock_timestamp() where job_id=j.id and attempt_no=j.attempt_count;
 update public.jobs set status='succeeded',lease_token=null,lease_expires_at=null,error_code=null where id=j.id;
 return rid;
end $$;
revoke all on function public.a2_publish_analysis(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.a2_publish_analysis(uuid,uuid,jsonb) to service_role;

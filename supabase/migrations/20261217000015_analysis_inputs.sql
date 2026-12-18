alter table public.sessions add column submitted_at timestamptz;
-- A2 confirmed-only immutable analysis inputs; no allowance settlement at enqueue.
create table public.analysis_inputs (
 job_id uuid not null references public.jobs(id),
 owner_id uuid not null,
 session_id uuid not null,
 answer_id uuid not null,
 transcript_id uuid not null references public.audio_transcripts(id),
 transcript_revision integer not null,
 position integer not null,
 question_en text not null,
 confirmed_text text not null,
 raw_text text not null,
 duration_ms bigint not null check(duration_ms>0),
 primary key(job_id,answer_id),
 foreign key(session_id,owner_id) references public.sessions(id,owner_id),
 foreign key(answer_id,owner_id) references public.answers(id,owner_id)
);
alter table public.analysis_inputs enable row level security;
revoke all on public.analysis_inputs from public,anon,authenticated;
grant select on public.analysis_inputs to authenticated;
create policy analysis_inputs_read on public.analysis_inputs for select to authenticated using (owner_id = auth.uid());

create function public.a2_request_analysis(p_session uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare s public.sessions; r public.recording_sessions; j uuid; n integer; confirmed integer; lang text;
begin
 if auth.uid() is null then raise exception 'analysis_auth_required'; end if;
 select * into s from public.sessions where id=p_session and owner_id=auth.uid() for update;
 if not found then raise exception 'analysis_session_unavailable'; end if;
 select id into j from public.jobs where session_id=p_session and owner_id=auth.uid()
  and kind='analyze_session' and idempotency_key='analyze-session:'||p_session::text||':a2';
 if found then return j; end if;
 if s.status not in ('draft','in_progress') then raise exception 'analysis_session_locked'; end if;
 select * into r from public.recording_sessions where session_id=p_session and owner_id=auth.uid() for update;
 if not found or r.end_reason is null or r.active_attempt is not null then raise exception 'analysis_recording_incomplete'; end if;
 perform 1 from public.audio_attempts where session_id=p_session and selected order by id for update;
 perform 1 from public.audio_transcripts where session_id=p_session order by id for update;
 select count(*) into n from public.audio_attempts where session_id=p_session and selected and status='uploaded';
 select count(*) into confirmed from public.audio_attempts a join public.audio_transcripts t on t.attempt_id=a.id
 where a.session_id=p_session and a.selected and a.status='uploaded' and a.expires_at>clock_timestamp()
 and t.confirmed_at is not null and t.confirmed_text is not null;
 if n not between 1 and 6 or confirmed<>n then raise exception 'analysis_confirmation_required'; end if;
 if not exists(select 1 from public.usage_reservations where session_id=p_session and owner_id=auth.uid() and status='reserved') then raise exception 'analysis_reservation_required'; end if;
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

create function public.a2_claim_analysis(p_lease_seconds integer default 300)
returns setof public.jobs language plpgsql security definer set search_path='' as $$
declare j public.jobs;
begin
 if p_lease_seconds is null or p_lease_seconds not between 30 and 300 then raise exception 'job_invalid_lease'; end if;
 select * into j from public.jobs where kind='analyze_session' and payload->>'version'='a2'
 and ((status='queued' and available_at<=clock_timestamp()) or (status='running' and lease_expires_at<=clock_timestamp()))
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
 update public.jobs set status='running',attempt_count=attempt_count+1,lease_token=gen_random_uuid(),
 lease_expires_at=clock_timestamp()+make_interval(secs=>p_lease_seconds),error_code=null where id=j.id returning * into j;
 insert into public.job_attempts(owner_id,job_id,attempt_no,status) values(j.owner_id,j.id,j.attempt_count,'running');
 return next j;
end $$;
revoke all on function public.a2_claim_analysis(integer) from public,anon,authenticated;
grant execute on function public.a2_claim_analysis(integer) to service_role;

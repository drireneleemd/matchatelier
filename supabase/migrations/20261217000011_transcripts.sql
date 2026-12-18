-- A2 immutable provider transcript and optimistic owner confirmation.
create table public.audio_transcripts (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null,
 session_id uuid not null,
 answer_id uuid not null,
 attempt_id uuid not null unique references public.audio_attempts(id),
 raw_text text not null check(length(raw_text)<=100000),
 confirmed_text text check(length(confirmed_text)<=20000),
 revision integer not null default 0 check(revision>=0),
 confirmed_at timestamptz,
 provider text not null check(provider in ('openai','groq')),
 model text not null,
 created_at timestamptz not null default clock_timestamp(),
 foreign key(session_id,owner_id) references public.sessions(id,owner_id),
 foreign key(answer_id,owner_id) references public.answers(id,owner_id)
);
alter table public.audio_transcripts enable row level security;
revoke all on public.audio_transcripts from anon,authenticated;
grant select on public.audio_transcripts to authenticated;
create policy transcript_read on public.audio_transcripts for select to authenticated using(owner_id = auth.uid());

create function public.a2_store_transcript(p_job uuid,p_token uuid,p_attempt uuid,p_text text,p_provider text,p_model text)
returns uuid language plpgsql security definer set search_path='' as $$
declare j public.jobs; a public.audio_attempts; t public.audio_transcripts;
begin
 select * into j from public.jobs where id=p_job for update;
 if not found or j.kind<>'transcribe_audio' or j.status<>'running' or j.lease_token is distinct from p_token or j.lease_expires_at<=clock_timestamp() then raise exception 'transcript_stale_lease'; end if;
 if j.payload->>'attemptId' is distinct from p_attempt::text then raise exception 'transcript_job_mismatch'; end if;
 perform 1 from public.recording_sessions where session_id=j.session_id for update;
 select * into a from public.audio_attempts where id=p_attempt and session_id=j.session_id and owner_id=j.owner_id;
 if not found or not a.selected or a.status<>'uploaded' or a.expires_at<=clock_timestamp() then raise exception 'transcript_take_unavailable'; end if;
 if p_text is null or length(p_text)>100000 or p_provider is null or p_provider not in ('openai','groq') or p_model is null or length(p_model) not between 1 and 120 then raise exception 'transcript_invalid'; end if;
 insert into public.audio_transcripts(owner_id,session_id,answer_id,attempt_id,raw_text,provider,model)
 values(a.owner_id,a.session_id,a.answer_id,a.id,p_text,p_provider,p_model)
 on conflict(attempt_id) do nothing;
 select * into t from public.audio_transcripts where attempt_id=a.id;
 if t.raw_text<>p_text or t.provider<>p_provider or t.model<>p_model then raise exception 'transcript_result_conflict'; end if;
 if not public.a2_finish_job(p_job,p_token) then raise exception 'transcript_stale_lease'; end if;
 return t.id;
end $$;

-- Authentication uses auth.uid(), never a caller-supplied owner.
-- Serialize against retakes through the A1 recording-session lock.
create function public.a2_confirm_transcript(p_id uuid,p_revision integer,p_text text)
returns integer language plpgsql security definer set search_path='' as $$
declare t public.audio_transcripts; a public.audio_attempts; s public.sessions;
begin
 if auth.uid() is null then raise exception 'transcript_auth_required'; end if;
 select * into t from public.audio_transcripts where id=p_id and owner_id=auth.uid();
 if not found then raise exception 'transcript_unavailable'; end if;
 select * into s from public.sessions where id=t.session_id and owner_id=auth.uid() for update;
 if s.status not in ('draft','in_progress') then raise exception 'transcript_session_locked'; end if;
 perform 1 from public.recording_sessions where session_id=t.session_id for update;
 select * into t from public.audio_transcripts where id=p_id for update;
 select * into a from public.audio_attempts where id=t.attempt_id;
 if not a.selected or a.status<>'uploaded' or a.expires_at<=clock_timestamp() then raise exception 'transcript_take_changed'; end if;
 if p_revision is null or t.revision<>p_revision then raise exception 'transcript_revision_conflict'; end if;
 if p_text is null or length(p_text)>20000 then raise exception 'transcript_invalid'; end if;
 update public.audio_transcripts set confirmed_text=p_text,confirmed_at=clock_timestamp(),revision=revision+1 where id=t.id returning revision into p_revision;
 return p_revision;
end $$;
revoke all on function public.a2_store_transcript(uuid,uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.a2_store_transcript(uuid,uuid,uuid,text,text,text) to service_role;
revoke all on function public.a2_confirm_transcript(uuid,integer,text) from public,anon;
grant execute on function public.a2_confirm_transcript(uuid,integer,text) to authenticated;

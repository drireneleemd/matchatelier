-- A1. Private immutable audio; all metadata mutations are server-only.
create table public.recording_sessions (
  session_id uuid primary key,
  owner_id uuid not null,
  used_ms bigint not null default 0 check (used_ms between 0 and 1440000),
  active_attempt uuid,
  captured_at timestamptz,
  end_reason text check (end_reason in ('time_cap','question_cap')),
  consent_version text not null,
  consent_at timestamptz not null default now(),
  foreign key (session_id, owner_id) references public.sessions(id,owner_id)
);
create table public.audio_attempts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  session_id uuid not null references public.recording_sessions(session_id),
  answer_id uuid not null,
  object_path text not null unique,
  mime text not null check (mime in ('audio/webm;codecs=opus','audio/webm','audio/mp4')),
  started_at timestamptz not null default now(),
  stopped_at timestamptz,
  duration_ms bigint,
  media_sha256 text,
  charged_ms bigint,
  status text not null default 'recording' check (status in ('recording','stopped','uploaded','deleting','deleted')),
  expires_at timestamptz not null default now() + interval '7 days',
  uploaded_at timestamptz,
  upload_token_until timestamptz,
  selected boolean not null default false,
  deletion_failures integer not null default 0,
  foreign key (answer_id,owner_id) references public.answers(id,owner_id)
);
create index audio_expiry on public.audio_attempts(expires_at) where status <> 'deleted';
alter table public.recording_sessions enable row level security;
alter table public.audio_attempts enable row level security;
revoke all on public.recording_sessions, public.audio_attempts from anon, authenticated;
grant select on public.recording_sessions, public.audio_attempts to authenticated;
create policy recording_read on public.recording_sessions for select to authenticated using(owner_id = auth.uid());
create policy audio_metadata_read on public.audio_attempts for select to authenticated using(owner_id = auth.uid());

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('interview-audio','interview-audio',false,26214400,array['audio/webm','audio/mp4'])
on conflict(id) do update set public=false,file_size_limit=26214400,allowed_mime_types=array['audio/webm','audio/mp4'];
-- No authenticated INSERT/UPDATE/DELETE policies: only server-signed immutable uploads.
-- No direct SELECT policy: playback is proxied after owner + expiry checks.
-- Restrictive guard also denies expired/direct access if a broad policy is later added.
create policy audio_private_guard on storage.objects as restrictive for all to anon, authenticated
using(bucket_id <> 'interview-audio')
with check(bucket_id <> 'interview-audio');

create or replace function public.audio_begin(p_owner uuid,p_session uuid,p_answer uuid,p_mime text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.recording_sessions; a public.audio_attempts; n timestamptz:=clock_timestamp();
begin
 select * into r from public.recording_sessions where session_id=p_session and owner_id=p_owner for update;
 if not found or r.end_reason is not null then raise exception 'Recording unavailable'; end if;
 if not exists(select 1 from public.sessions where id=p_session and owner_id=p_owner and status in ('draft','in_progress')) then raise exception 'Session unavailable'; end if;
 if r.active_attempt is not null then raise exception 'Another recording is active; recover it first'; end if;
 if not exists(select 1 from public.answers where id=p_answer and session_id=p_session and owner_id=p_owner and position<=6) then raise exception 'Answer unavailable'; end if;
 if r.used_ms>=1440000 then raise exception 'Recording time exhausted'; end if;
 insert into public.audio_attempts(owner_id,session_id,answer_id,object_path,mime,started_at)
 values(p_owner,p_session,p_answer,p_owner::text||'/'||p_session::text||'/'||gen_random_uuid()::text,p_mime,n) returning * into a;
 update public.recording_sessions set active_attempt=a.id where session_id=p_session;
 return jsonb_build_object('attemptId',a.id,'remainingMs',1440000-r.used_ms);
end $$;
create or replace function public.audio_stop(p_owner uuid,p_attempt uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.audio_attempts; r public.recording_sessions; n timestamptz:=clock_timestamp();
begin
 select * into a from public.audio_attempts where id=p_attempt and owner_id=p_owner;
 if not found then raise exception 'Recording unavailable'; end if;
 select * into r from public.recording_sessions where session_id=a.session_id and owner_id=p_owner for update;
 select * into a from public.audio_attempts where id=p_attempt for update;
 if a.status<>'recording' then return jsonb_build_object('usedMs',r.used_ms,'ended',r.end_reason is not null); end if;
 -- Stop is transport state only. Keep the active slot until verified settlement.
 update public.audio_attempts set stopped_at=n,status='stopped' where id=a.id;
 return jsonb_build_object('usedMs',r.used_ms,'ended',r.end_reason is not null);
end $$;
create or replace function public.audio_finalize(p_owner uuid,p_attempt uuid,p_measured_ms bigint,p_digest text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.audio_attempts; r public.recording_sessions; count_answers integer; uploaded timestamptz; charged bigint;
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
 if count_answers>=6 then
 update public.recording_sessions set end_reason=coalesce(end_reason,'question_cap'),captured_at=coalesce(captured_at,clock_timestamp()) where session_id=a.session_id;
 end if;
 return jsonb_build_object('usedMs',r.used_ms,'ended',r.end_reason is not null or count_answers>=6);
end $$;
revoke all on function public.audio_begin(uuid,uuid,uuid,text),public.audio_stop(uuid,uuid),public.audio_finalize(uuid,uuid,bigint,text) from public,anon,authenticated;
grant execute on function public.audio_begin(uuid,uuid,uuid,text),public.audio_stop(uuid,uuid),public.audio_finalize(uuid,uuid,bigint,text) to service_role;

-- Deletion receipt and metadata settlement are one transaction. Storage bytes
-- are removed through the Storage API BEFORE this RPC; never SQL-delete objects.
create or replace function public.audio_mark_deleted(p_attempt uuid)
returns void language plpgsql security definer set search_path='' as $$
declare a public.audio_attempts; r public.recording_sessions;
begin
 select * into a from public.audio_attempts where id=p_attempt;
 if not found then raise exception 'Attempt unavailable'; end if;
 select * into r from public.recording_sessions where session_id=a.session_id for update;
 select * into a from public.audio_attempts where id=p_attempt for update;
 if a.status='deleted' then return; end if;
 if a.status<>'deleting' then raise exception 'Deletion must be claimed first'; end if;
 if a.expires_at>clock_timestamp() then raise exception 'Attempt not expired'; end if;
 update public.audio_attempts set status='deleted',selected=false where id=a.id;
 update public.recording_sessions set active_attempt=null where session_id=a.session_id and active_attempt=a.id;
 insert into public.audit_events(owner_id,event_type,entity_type,entity_id)
 values(a.owner_id,'audio_retention_deleted','audio_attempt',a.id);
end $$;
revoke all on function public.audio_mark_deleted(uuid) from public,anon,authenticated;
grant execute on function public.audio_mark_deleted(uuid) to service_role;

-- Reserve before signing. Upload tokens last 2 hours; ten minutes cover the
-- bounded signing request. Near-expiry issuance fails closed.
create or replace function public.audio_reserve_upload(p_owner uuid,p_attempt uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare a public.audio_attempts; r public.recording_sessions; n timestamptz;
begin
 select * into a from public.audio_attempts where id=p_attempt and owner_id=p_owner;
 if not found then raise exception 'Recording unavailable'; end if;
 select * into r from public.recording_sessions where session_id=a.session_id for update;
 select * into a from public.audio_attempts where id=p_attempt for update;
 n:=clock_timestamp();
 if a.status<>'stopped' or a.expires_at<=n+interval '130 minutes' then raise exception 'Upload unavailable or too near expiry'; end if;
 update public.audio_attempts set upload_token_until=n+interval '130 minutes' where id=a.id;
 return jsonb_build_object('path',a.object_path);
end $$;
create or replace function public.audio_claim_deletion(p_attempt uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare a public.audio_attempts; r public.recording_sessions;
begin
 select * into a from public.audio_attempts where id=p_attempt;
 if not found then return false; end if;
 select * into r from public.recording_sessions where session_id=a.session_id for update;
 select * into a from public.audio_attempts where id=p_attempt for update;
 if a.status='deleted' or a.expires_at>clock_timestamp()
 or a.upload_token_until>clock_timestamp() then return false; end if;
 -- Terminal claim, NOT an expiring lease. Retries repeat Storage API removal.
 update public.audio_attempts set status='deleting',selected=false where id=a.id;
 return true;
end $$;
create or replace function public.audio_orphan_candidates()
returns table(object_path text) language sql security definer set search_path='' as $$
 select o.name from storage.objects o
 left join public.audio_attempts a on a.object_path=o.name
 where o.bucket_id='interview-audio'
 and o.created_at<=clock_timestamp()-interval '7 days'
 and (a.id is null or a.status='deleted')
 order by o.created_at limit 100
$$;
revoke all on function public.audio_reserve_upload(uuid,uuid),public.audio_claim_deletion(uuid),public.audio_orphan_candidates() from public,anon,authenticated;
grant execute on function public.audio_reserve_upload(uuid,uuid),public.audio_claim_deletion(uuid),public.audio_orphan_candidates() to service_role;

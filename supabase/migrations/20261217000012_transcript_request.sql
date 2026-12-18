-- Owner-authenticated enqueue, serialized with A1 recording finalization/retakes.
create function public.a2_request_transcription(p_session uuid,p_attempt uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare s public.sessions; a public.audio_attempts;
begin
 if auth.uid() is null then raise exception 'transcript_auth_required'; end if;
 select * into s from public.sessions where id=p_session and owner_id=auth.uid() for update;
 if not found or s.status not in ('draft','in_progress') then raise exception 'transcript_session_unavailable'; end if;
 perform 1 from public.recording_sessions where session_id=s.id for update;
 select * into a from public.audio_attempts where id=p_attempt and session_id=s.id and owner_id=auth.uid();
 if not found or not a.selected or a.status<>'uploaded' or a.expires_at<=clock_timestamp() then raise exception 'transcript_take_unavailable'; end if;
 return public.a2_enqueue_job(s.id,'transcribe_audio','transcript:'||a.id::text,jsonb_build_object('attemptId',a.id));
end $$;
revoke all on function public.a2_request_transcription(uuid,uuid) from public,anon;
grant execute on function public.a2_request_transcription(uuid,uuid) to authenticated;

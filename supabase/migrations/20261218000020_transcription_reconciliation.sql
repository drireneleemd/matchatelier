-- Reconcile only an explicitly reported duration charge against this dispatch.
-- Missing/unknown usage retains its full duration-derived hold. No stale or
-- cross-job settlement, no upward clamping, no settlement of a primary via fallback.
create function public.a2_reconcile_transcription_cost(
  p_job uuid,p_token uuid,p_fallback boolean,p_actual bigint)
returns boolean language plpgsql security definer set search_path=public as $$
declare j public.jobs; h public.ai_cost_holds;
begin
  select * into j from public.jobs where id=p_job for update;
  if not found or j.kind<>'transcribe_audio' or j.status<>'running'
    or j.lease_token is distinct from p_token or j.lease_expires_at<=clock_timestamp()
    or p_fallback is null or p_actual is null or p_actual<=0 then return false; end if;
  perform pg_advisory_xact_lock(72419,2);
  select * into h from public.ai_cost_holds
    where dispatch_job_id=p_job and dispatch_lease_token=p_token
      and idempotency_key=case when p_fallback then 'transcription-fallback:' else 'transcription:' end||p_token::text
    for update;
  if not found then return false; end if;
  if h.status='settled' then return h.charged_microusd=p_actual; end if;
  if h.status<>'dispatched' or p_actual>h.ceiling_microusd then return false; end if;
  perform public.ai_settle_cost(h.id,p_actual);
  return true;
end $$;
revoke all on function public.a2_reconcile_transcription_cost(uuid,uuid,boolean,bigint) from public,anon,authenticated;
grant execute on function public.a2_reconcile_transcription_cost(uuid,uuid,boolean,bigint) to service_role;

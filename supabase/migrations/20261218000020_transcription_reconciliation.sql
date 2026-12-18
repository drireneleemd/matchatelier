-- Explicit reported duration only. Unknown charges retain the complete hold.
create function public.a2_reconcile_transcription_cost(
 p_job uuid,p_token uuid,p_fallback boolean,p_actual bigint)
returns boolean language plpgsql security definer set search_path=public as $$
declare j public.jobs; h public.ai_cost_holds; v_hold uuid;
begin
 select * into j from public.jobs where id=p_job for update;
 if not found or j.kind<>'transcribe_audio' or j.status<>'running'
  or j.lease_token is distinct from p_token or j.lease_expires_at<=clock_timestamp()
  or p_fallback is null or p_actual is null or p_actual<=0 then return false; end if;
 perform pg_advisory_xact_lock(72419,2);
 if p_fallback then
  select * into h from public.ai_cost_holds
   where dispatch_job_id=p_job and dispatch_lease_token=p_token and id<>p_token for update;
 else
  select * into h from public.ai_cost_holds
   where id=p_token and dispatch_job_id=p_job and dispatch_lease_token=p_token for update;
 end if;
 if not found then return false; end if;
 if h.state='settled' then return h.charged_microusd=p_actual; end if;
 if h.state<>'dispatched' or p_actual>h.ceiling_microusd then return false; end if;
 perform public.ai_finish_cost(h.id,p_actual);
 return true;
end $$;
revoke all on function public.a2_reconcile_transcription_cost(uuid,uuid,boolean,bigint) from public,anon,authenticated;
grant execute on function public.a2_reconcile_transcription_cost(uuid,uuid,boolean,bigint) to service_role;

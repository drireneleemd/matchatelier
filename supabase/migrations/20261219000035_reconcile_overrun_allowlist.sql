
-- Permit honest recording of already-incurred overruns; reservation/dispatch caps are NOT raised.
alter table public.ai_cost_holds drop constraint ai_cost_holds_check;
create or replace function public.a2_reconcile_analysis_cost(p_job uuid,p_token uuid,p_hold uuid,
 p_request text,p_model text,p_input bigint,p_output bigint,p_input_rate bigint,p_output_rate bigint)
returns boolean language plpgsql security definer set search_path='' as $$
declare j public.jobs; h public.ai_cost_holds; r public.analysis_usage_receipts; actual bigint;
begin
 select * into j from public.jobs where id=p_job for update;
 if not found or j.kind<>'analyze_session' or j.status<>'running'
 or j.lease_token is distinct from p_token or j.lease_expires_at<=clock_timestamp() then return false; end if;
 if p_request is null or p_request !~ '^[a-zA-Z0-9_-]{1,200}$' or p_model is null
 or length(p_model) not between 1 and 200 or p_input is null or p_output is null
 or p_input<0 or p_output<0 or p_input_rate is null or p_output_rate is null
 or p_input_rate<=0 or p_output_rate<=0 then return false; end if;
 -- Fixed server allowlist; caller rates are compatibility assertions, never pricing authority.
 if p_model is distinct from 'gpt-5.4-mini' or p_input_rate is distinct from 750000::bigint or p_output_rate is distinct from 4500000::bigint then return false; end if;
 perform pg_advisory_xact_lock(72419,2);
 select * into h from public.ai_cost_holds where id=p_hold for update;
 if not found or h.dispatch_job_id is distinct from p_job or h.dispatch_lease_token is distinct from p_token
 or h.session_id is distinct from j.session_id or h.owner_id is distinct from j.owner_id then return false; end if;
 actual:=ceil((p_input::numeric*750000+p_output::numeric*4500000)/1000000)::bigint;
 
 select * into r from public.analysis_usage_receipts where hold_id=p_hold;
 if found then
 return r.job_id=p_job and r.request_id=p_request and r.model=p_model and r.input_tokens=p_input
 and r.output_tokens=p_output and r.input_rate=p_input_rate and r.output_rate=p_output_rate
 and r.actual_microusd=actual and h.state='settled' and h.charged_microusd=actual;
 end if;
 if h.state<>'dispatched' or exists(select 1 from public.analysis_usage_receipts where request_id=p_request) then return false; end if;
 insert into public.analysis_usage_receipts(hold_id,job_id,request_id,model,input_tokens,output_tokens,input_rate,output_rate,actual_microusd)
 values(p_hold,p_job,p_request,p_model,p_input,p_output,p_input_rate,p_output_rate,actual);
 -- A known invoice liability must not remain an unknown ceiling hold.
 update public.ai_cost_holds set state='settled',charged_microusd=actual where id=p_hold;
 if actual>h.ceiling_microusd then
 insert into public.audit_events(owner_id,event_type,entity_type,entity_id,metadata)
 values(j.owner_id,'analysis_cost_overrun','ai_cost_hold',p_hold,jsonb_build_object('ceiling',h.ceiling_microusd,'actual',actual));
 end if;
 return true;
end $$;
revoke all on function public.a2_reconcile_analysis_cost(uuid,uuid,uuid,text,text,bigint,bigint,bigint,bigint) from public,anon,authenticated;
grant execute on function public.a2_reconcile_analysis_cost(uuid,uuid,uuid,text,text,bigint,bigint,bigint,bigint) to service_role;

-- Worker interface deliberately has no rate parameters.
create function public.a2_reconcile_analysis_receipt(p_job uuid,p_token uuid,p_hold uuid,p_request text,p_model text,p_input bigint,p_output bigint)
returns boolean language sql security definer set search_path='' as $$
 select public.a2_reconcile_analysis_cost(p_job,p_token,p_hold,p_request,p_model,p_input,p_output,750000,4500000)
$$;
revoke all on function public.a2_reconcile_analysis_receipt(uuid,uuid,uuid,text,text,bigint,bigint) from public,anon,authenticated;
grant execute on function public.a2_reconcile_analysis_receipt(uuid,uuid,uuid,text,text,bigint,bigint) to service_role;
-- Recheck incurred totals before every dispatch, including reservations predating an overrun.
create or replace function public.ai_dispatch_cost(p_id uuid)
returns boolean language plpgsql security definer set search_path='' as $$
declare h public.ai_cost_holds; m date;
begin
 perform pg_advisory_xact_lock(72419,2);
 select * into h from public.ai_cost_holds where id=p_id for update;
 if not found then raise exception 'ai_reservation_missing'; end if;
 if h.state<>'reserved' then return false; end if;
 m:=date_trunc('month',clock_timestamp() at time zone 'UTC')::date;
 if (select coalesce(sum(charged_microusd),0) from public.ai_cost_holds where session_id=h.session_id)>1000000
 or (select coalesce(sum(charged_microusd),0) from public.ai_cost_holds where month_start=m)
 + (case when m<>h.month_start then h.charged_microusd else 0 end)>50000000 then
 update public.ai_cost_holds set state='released',charged_microusd=0 where id=p_id;
 return false;
 end if;
 update public.ai_cost_holds set state='dispatched',month_start=m where id=p_id;
 return true;
end $$;

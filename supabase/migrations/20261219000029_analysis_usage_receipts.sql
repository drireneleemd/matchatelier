-- Additive: actual usage shrinks only its own dispatched hold. Caps remain unchanged.
create table public.analysis_usage_receipts (
 hold_id uuid primary key references public.ai_cost_holds(id),
 job_id uuid not null references public.jobs(id),
 request_id text not null unique check(request_id ~ '^[a-zA-Z0-9_-]{1,200}$'),
 model text not null check(length(model) between 1 and 200),
 input_tokens bigint not null check(input_tokens>=0),
 output_tokens bigint not null check(output_tokens>=0),
 input_rate bigint not null check(input_rate>0),
 output_rate bigint not null check(output_rate>0),
 actual_microusd bigint not null check(actual_microusd>=0),
 created_at timestamptz not null default clock_timestamp()
);
alter table public.analysis_usage_receipts enable row level security;
revoke all on public.analysis_usage_receipts from public,anon,authenticated;
grant select,insert on public.analysis_usage_receipts to service_role;
create trigger analysis_usage_receipt_immutable before update or delete on public.analysis_usage_receipts
for each row execute function public.guard_session_policy_snapshot();

create function public.a2_reconcile_analysis_cost(p_job uuid,p_token uuid,p_hold uuid,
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
 perform pg_advisory_xact_lock(72419,2);
 select * into h from public.ai_cost_holds where id=p_hold for update;
 if not found or h.dispatch_job_id is distinct from p_job or h.dispatch_lease_token is distinct from p_token
 or h.session_id is distinct from j.session_id or h.owner_id is distinct from j.owner_id then return false; end if;
 actual:=ceil((p_input::numeric*p_input_rate+p_output::numeric*p_output_rate)/1000000)::bigint;
 if actual>h.ceiling_microusd then return false; end if;
 select * into r from public.analysis_usage_receipts where hold_id=p_hold;
 if found then
 return r.job_id=p_job and r.request_id=p_request and r.model=p_model and r.input_tokens=p_input
 and r.output_tokens=p_output and r.input_rate=p_input_rate and r.output_rate=p_output_rate
 and r.actual_microusd=actual and h.state='settled' and h.charged_microusd=actual;
 end if;
 if h.state<>'dispatched' or exists(select 1 from public.analysis_usage_receipts where request_id=p_request) then return false; end if;
 insert into public.analysis_usage_receipts(hold_id,job_id,request_id,model,input_tokens,output_tokens,input_rate,output_rate,actual_microusd)
 values(p_hold,p_job,p_request,p_model,p_input,p_output,p_input_rate,p_output_rate,actual);
 perform public.ai_finish_cost(p_hold,actual);
 return true;
end $$;
revoke all on function public.a2_reconcile_analysis_cost(uuid,uuid,uuid,text,text,bigint,bigint,bigint,bigint) from public,anon,authenticated;
grant execute on function public.a2_reconcile_analysis_cost(uuid,uuid,uuid,text,text,bigint,bigint,bigint,bigint) to service_role;

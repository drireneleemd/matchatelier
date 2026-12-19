-- ADR-0015. Historical balances/jobs remain readable; no conversion or account backfill.
revoke all on public.sessions,public.answers from public,anon,authenticated;
grant select on public.sessions,public.answers to authenticated;
grant select,insert,update,delete on public.sessions,public.answers to service_role;
-- Revoke column ACLs as well as table ACLs (including platform default grants).
do $$ declare r record; begin
 for r in select table_name,column_name from information_schema.columns where table_schema='public' and table_name in ('sessions','answers') loop
 execute format('revoke insert (%I),update (%I),references (%I) on public.%I from public,anon,authenticated',r.column_name,r.column_name,r.column_name,r.table_name);
 end loop;
end $$;
drop policy sessions_insert_own on public.sessions;
drop policy sessions_update_own on public.sessions;
drop policy sessions_delete_own on public.sessions;
drop policy answers_insert_own on public.answers;
drop policy answers_update_own on public.answers;
drop policy answers_delete_own on public.answers;
create or replace function public.session_v3_access() returns jsonb
language plpgsql security definer set search_path='' as $$
declare owner uuid:=auth.uid(); paid boolean; used boolean;
begin
 if owner is null then raise exception 'auth_required'; end if;
 select exists(select 1 from public.paid_review_entitlements where owner_id=owner and revoked_at is null and starts_at<=now() and expires_at>now()) into paid;
 select exists(select 1 from public.free_session_claims where owner_id=owner)
 into used;
 return jsonb_build_object('paid',paid,'available',paid or (not used and exists(select 1 from public.grants where owner_id=owner and status='active' and starts_at<=now() and (expires_at is null or expires_at>now()))),'freeUsed',used);
end $$;
revoke all on function public.session_v3_access() from public,anon;
grant execute on function public.session_v3_access() to authenticated;


-- Explicit operator-issued paid-equivalent v3 access. NOT proof of a financial payment.
-- Never inferred from role/email/legacy balance; no grants issued by this migration.
create function public.grant_paid_v3(p_owner uuid,p_reference text,p_starts timestamptz,p_expires timestamptz)
returns void language plpgsql security definer set search_path='' as $$
begin
 if p_owner is null or coalesce(length(trim(p_reference)),0) not between 1 and 180
 or p_starts is null or p_expires is null or p_expires<=p_starts then raise exception 'invalid_v3_grant'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner::text,0));
 if exists(select 1 from public.paid_review_entitlements where owner_id=p_owner
 and payment_reference='operator:'||p_reference and starts_at=p_starts and expires_at=p_expires and revoked_at is null) then return; end if;
 insert into public.paid_review_entitlements(owner_id,payment_reference,starts_at,expires_at)
 values(p_owner,'operator:'||p_reference,p_starts,p_expires)
 on conflict(owner_id) do update set payment_reference=excluded.payment_reference,starts_at=excluded.starts_at,expires_at=excluded.expires_at,revoked_at=null;
 insert into public.audit_events(owner_id,event_type,entity_type,entity_id,metadata)
 values(p_owner,'direct_paid_v3_grant','user',p_owner,jsonb_build_object('reference',p_reference,'starts_at',p_starts,'expires_at',p_expires,'financial_payment',false));
end $$;
revoke all on function public.grant_paid_v3(uuid,text,timestamptz,timestamptz) from public,anon,authenticated;
grant execute on function public.grant_paid_v3(uuid,text,timestamptz,timestamptz) to service_role;
create or replace function public.start_credit_session(p_key text,p_questions uuid[])
returns public.sessions language plpgsql security definer set search_path='' as $$
begin raise exception 'legacy_question_credits_retired'; end $$;
create or replace function public.start_bank_session(p_key text,p_count integer)
returns public.sessions language plpgsql security definer set search_path='' as $$
begin raise exception 'legacy_question_credits_retired'; end $$;
create or replace function public.reserve_full_session(p_owner_id uuid,p_idempotency_key text,p_session_id uuid default null)
returns public.usage_reservations language plpgsql security definer set search_path='' as $$
begin raise exception 'legacy_question_credits_retired'; end $$;
-- Keep historical abandon/release/publication available; never create a new credit reservation.

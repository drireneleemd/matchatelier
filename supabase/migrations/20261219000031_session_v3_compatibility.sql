create or replace function public.start_credit_session(p_key text,p_questions uuid[])
returns public.sessions language plpgsql security definer set search_path='' as $$
declare s public.sessions; n integer:=cardinality(p_questions); owner uuid:=auth.uid();
begin
 if owner is null then raise exception 'auth_required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(owner::text,0));
 if n is null or n not between 1 and 6 or coalesce(length(trim(p_key)),0) not between 1 and 200 then raise exception 'invalid_question_count'; end if;
 select * into s from public.sessions where owner_id=owner and idempotency_key=p_key;
 if found then
 if s.question_count<>n then raise exception 'idempotency_conflict'; end if;
 return s;
 end if;
 select * into s from public.sessions where owner_id=owner and status in ('draft','in_progress') order by created_at desc limit 1;
 if found then return s; end if;
 if exists(select 1 from public.free_session_claims where owner_id=owner) or exists(select 1 from public.session_policy_snapshots where owner_id=owner) then raise exception 'use_session_v3_start'; end if;
 if (select count(distinct id) from public.question_versions where id=any(p_questions) and is_active)<>n then raise exception 'invalid_questions'; end if;
 insert into public.sessions(owner_id,status,question_count,idempotency_key,started_at) values(owner,'in_progress',n,p_key,clock_timestamp()) returning * into s;
 insert into public.answers(owner_id,session_id,question_version_id,position) select owner,s.id,q,ord from unnest(p_questions) with ordinality x(q,ord);
 perform public.reserve_full_session(owner,'full-session:'||s.id::text,s.id);
 return s;
end $$;
revoke all on function public.start_credit_session(text,uuid[]) from public,anon;
grant execute on function public.start_credit_session(text,uuid[]) to authenticated;

-- Summary checkpoints are forbidden for free v3 sessions even for service-role callers.
create function public.guard_v3_summary_checkpoint() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.step='summary' and exists(select 1 from public.jobs j join public.session_policy_snapshots p on p.session_id=j.session_id where j.id=new.job_id and not p.paid_review) then raise exception 'paid_review_required'; end if;
 return new;
end $$;
create trigger v3_summary_checkpoint before insert on public.analysis_checkpoints for each row execute function public.guard_v3_summary_checkpoint();

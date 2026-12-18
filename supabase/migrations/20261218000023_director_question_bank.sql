-- Director bank: append-only content versions, additive profile + answer snapshots.
alter table public.profiles add column specialty text check (specialty is null or length(specialty) between 1 and 100);
alter table public.question_versions add column bank_source text;
alter table public.question_versions add column specialty_filter text;
alter table public.answers add column question_prompt_en text;
alter table public.answers add column question_category text;

create function public.import_director_questions(p_rows jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare item jsonb; raw text; prompt text; cat text; key text; filt text; old public.question_versions; changed integer:=0;
begin
 perform pg_advisory_xact_lock(hashtextextended('director-question-import',0));
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows)=0 then raise exception 'invalid_question_import'; end if;
 for item in select value from jsonb_array_elements(p_rows) loop
 raw:=trim(item->>'question');
 cat:=lower(regexp_replace(trim(item->>'category'),'\s+',' ','g'));
 if raw is null or length(raw) not between 1 and 4000 or cat is null or length(cat) not between 1 and 200 then raise exception 'invalid_question_row'; end if;
 if cat in ('general','general questions') then cat:='general'; else cat:=trim(both '-' from regexp_replace(cat,'[^a-z0-9]+','-','g')); end if;
 key:=coalesce(nullif(trim(item->>'id'),''),'director-'||md5(lower(regexp_replace(regexp_replace(raw,'\s+',' ','g'),'[?.!]+$',''))));
 if key !~ '^[a-z0-9][a-z0-9-]{0,99}$' then raise exception 'invalid_question_id'; end if;
 raw:=regexp_replace(raw,'\s+',' ','g');
 prompt:=regexp_replace(raw,'the specialty\s*\(you( are|’re|''re) applying to\)|the specialty you( are|’re|''re) applying to','{{specialty}}','gi');
 prompt:=regexp_replace(prompt,'your chosen specialty|your given specialty|your specialty of choice|your specialty|our specialty|the specialty','{{specialty}}','gi');
 filt:=case when raw like '%(if you are applying to IM)%' then 'internal medicine' else null end;
 select * into old from public.question_versions where slug=key order by version desc limit 1;
 if found and old.bank_source is distinct from 'director' then raise exception 'question_id_owned_by_other_source'; end if;
 if found and old.prompt_en=prompt and old.category=cat and old.specialty_filter is not distinct from filt then continue; end if;
 update public.question_versions set is_active=false where slug=key and is_active;
 insert into public.question_versions(slug,version,prompt_en,category,is_active,bank_source,specialty_filter)
 values(key,coalesce(old.version,0)+1,prompt,cat,true,'director',filt);
 changed:=changed+1;
 end loop;
 return changed;
end $$;
revoke all on function public.import_director_questions(jsonb) from public,anon,authenticated;
grant execute on function public.import_director_questions(jsonb) to service_role;

-- Snapshot on insert, including direct legacy RPC calls. Never trust client prompt text.
create function public.snapshot_question_prompt() returns trigger
language plpgsql security definer set search_path='' as $$
declare q public.question_versions; spec text;
begin
 if tg_op='UPDATE' then
  if new.question_version_id is distinct from old.question_version_id or new.question_prompt_en is distinct from old.question_prompt_en or new.question_category is distinct from old.question_category then raise exception 'immutable_question_snapshot'; end if;
  return new;
 end if;
 select * into q from public.question_versions where id=new.question_version_id;
 select specialty into spec from public.profiles where id=new.owner_id;
 new.question_prompt_en:=replace(q.prompt_en,'{{specialty}}',coalesce(nullif(trim(spec),''),'your chosen specialty'));
 new.question_category:=q.category;
 return new;
end $$;


-- Existing answers keep their original template text, not today's profile.
update public.answers a set question_prompt_en=q.prompt_en,question_category=q.category
from public.question_versions q where q.id=a.question_version_id and a.question_prompt_en is null;
create trigger answers_question_snapshot before insert or update on public.answers for each row execute function public.snapshot_question_prompt();

create function public.snapshot_analysis_question() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 select coalesce(a.question_prompt_en,new.question_en) into new.question_en
 from public.answers a where a.id=new.answer_id and a.owner_id=new.owner_id and a.session_id=new.session_id;
 return new;
end $$;
create trigger analysis_question_snapshot before insert on public.analysis_inputs for each row execute function public.snapshot_analysis_question();

-- Old inactive versions remain readable only when referenced by the owner's answers.
alter policy question_versions_select_authenticated on public.question_versions
using (is_active or exists(select 1 from public.answers a where a.question_version_id=question_versions.id and a.owner_id=auth.uid()));

create function public.start_bank_session(p_key text,p_count integer) returns public.sessions
language plpgsql security definer set search_path='' as $$
declare owner uuid:=auth.uid(); s public.sessions; spec text; ids uuid[];
begin
 if owner is null then raise exception 'auth_required'; end if;
 if p_count is null or p_count not between 1 and 6 or coalesce(length(trim(p_key)),0) not between 1 and 200 then raise exception 'invalid_question_count'; end if;
 perform pg_advisory_xact_lock(hashtextextended(owner::text,0));
 select * into s from public.sessions where owner_id=owner and idempotency_key=p_key;
 if found then
  if s.question_count<>p_count then raise exception 'idempotency_conflict'; end if;
  return s;
 end if;
 select * into s from public.sessions where owner_id=owner and status in ('draft','in_progress') order by created_at desc limit 1;
 if found then return s; end if;
 select lower(trim(specialty)) into spec from public.profiles where id=owner;
 -- One question per category before any repeats; deterministic per owner/key,
 -- independent of spreadsheet ordering and category size.
 with eligible as (
  select distinct on (slug) * from public.question_versions
  where is_active and bank_source='director' and (specialty_filter is null or specialty_filter=spec)
  order by slug,version desc
 ), ranked as (
  select id,category,row_number() over(partition by category order by md5(owner::text||p_key||slug),id) as round
  from eligible
 ), picked as (
  select * from ranked order by round,md5(owner::text||p_key||category),id limit p_count
 )
 select array_agg(id order by round,md5(owner::text||p_key||category),id) into ids from picked;
 if coalesce(cardinality(ids),0)<>p_count then raise exception 'question_bank_incomplete'; end if;
 -- Existing atomic reserve, owner locking, and allowance checks remain authoritative.
 s:=public.start_credit_session(p_key,ids);
 return s;
end $$;
revoke all on function public.start_bank_session(text,integer) from public,anon;
grant execute on function public.start_bank_session(text,integer) to authenticated;

create function public.guard_question_version() returns trigger language plpgsql set search_path='' as $$
begin
 if new.slug is distinct from old.slug or new.version is distinct from old.version
 or new.prompt_en is distinct from old.prompt_en or new.category is distinct from old.category
 or new.bank_source is distinct from old.bank_source or new.specialty_filter is distinct from old.specialty_filter
 then raise exception 'immutable_question_version'; end if;
 return new;
end $$;
create trigger question_version_immutable before update on public.question_versions for each row execute function public.guard_question_version();

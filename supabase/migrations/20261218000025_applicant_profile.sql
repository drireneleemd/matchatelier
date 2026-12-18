-- Optional applicant context. Existing owner-only profile RLS remains authoritative.
alter table public.profiles
 add column specialties text[] not null default '{}',
 add column interview_year integer check(interview_year between 1900 and 2100),
 add column match_year integer check(match_year between 1900 and 2100),
 add column contact_email text check(contact_email is null or (length(contact_email)<=254 and contact_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
 add column step1_status text check(step1_status in ('pass','fail','not_taken','pending')),
 add column step2_ck integer check(step2_ck between 1 and 300),
 add column step3 integer check(step3 between 1 and 300),
 add column img_status text check(img_status in ('us_md','us_do','us_img','non_us_img','other')),
 add column graduation_year integer check(graduation_year between 1900 and 2100),
 add column visa_need text check(visa_need in ('none','j1','h1b','unsure','other')),
 add column prior_residency text check(prior_residency in ('none','current','completed','partial')),
 add column research_experience text check(research_experience in ('none','some','substantial')),
 add column use_profile_context boolean not null default false,
 add column applicant_profile_saved boolean not null default false;
update public.profiles set specialties=array[specialty] where specialty is not null;

create function public.validate_applicant_profile() returns trigger language plpgsql set search_path='' as $$
declare s text; seen text[]:='{}';
begin
 if tg_op='INSERT' and cardinality(new.specialties)=0 and new.specialty is not null then new.specialties:=array[new.specialty]; end if;
 if cardinality(new.specialties)>3 then raise exception 'profile_specialty_limit'; end if;
 foreach s in array new.specialties loop
  if s is null or length(trim(s)) not between 1 and 100 or s ~ '[[:cntrl:]]' or lower(trim(s))=any(seen) then raise exception 'profile_specialty_invalid'; end if;
  seen:=array_append(seen,lower(trim(s)));
 end loop;
 -- Compatibility for old clients; new clients explicitly supply the ordered array.
 if tg_op='UPDATE' and new.specialty is distinct from old.specialty and new.specialties is not distinct from old.specialties then
  new.specialties:=case when new.specialty is null then '{}'::text[] else array[new.specialty] end;
 end if;
 new.specialty:=new.specialties[1];
 return new;
end $$;
create trigger profiles_applicant_validation before insert or update on public.profiles for each row execute function public.validate_applicant_profile();

-- Snapshot only allowlisted, opted-in background; email/name never enter AI context.
create function public.applicant_feedback_context(p_owner uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when p.use_profile_context then jsonb_strip_nulls(jsonb_build_object(
 'specialties',p.specialties,'interviewYear',p.interview_year,'matchYear',p.match_year,
 'step1',p.step1_status,'step2Ck',p.step2_ck,'step3',p.step3,'graduateBackground',p.img_status,
 'graduationYear',p.graduation_year,'visaNeed',p.visa_need,'priorResidency',p.prior_residency,
 'researchExperience',p.research_experience)) else '{}'::jsonb end
 from public.profiles p where p.id=p_owner
$$;
revoke all on function public.applicant_feedback_context(uuid) from public,anon,authenticated;

alter table public.sessions add column applicant_context jsonb not null default '{}';
create function public.snapshot_applicant_context() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if new.applicant_context is distinct from old.applicant_context then raise exception 'immutable_applicant_context'; end if;
 else
  new.applicant_context:=coalesce(public.applicant_feedback_context(new.owner_id),'{}'::jsonb);
 end if;
 return new;
end $$;
create trigger sessions_applicant_context before insert or update on public.sessions for each row execute function public.snapshot_applicant_context();
alter table public.analysis_inputs add column applicant_context jsonb not null default '{}';
create function public.snapshot_analysis_context() returns trigger language plpgsql security definer set search_path='' as $$
begin
 select s.applicant_context into new.applicant_context from public.sessions s where s.id=new.session_id and s.owner_id=new.owner_id;
 return new;
end $$;
create trigger analysis_applicant_context before insert on public.analysis_inputs for each row execute function public.snapshot_analysis_context();

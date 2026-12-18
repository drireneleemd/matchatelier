-- Director-approved optional self-reported coaching context, not credential verification.
alter table public.profiles
 add column usce_type text check(usce_type in ('none','hands_on','observership','mixed','other')),
 add column usce_months integer check(usce_months between 0 and 600),
 add column ecfmg_status text check(ecfmg_status in ('not_applicable','not_started','in_progress','certified','unsure')),
 add column training_stage text check(training_stage in ('medical_student','graduate','intern','resident','fellow','practicing','other'));
create or replace function public.applicant_feedback_context(p_owner uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select case when p.use_profile_context then jsonb_strip_nulls(jsonb_build_object(
 'specialties',p.specialties,'interviewYear',p.interview_year,'matchYear',p.match_year,
 'step1',p.step1_status,'step2Ck',p.step2_ck,'step3',p.step3,'graduateBackground',p.img_status,
 'graduationYear',p.graduation_year,'visaNeed',p.visa_need,'priorResidency',p.prior_residency,
 'researchExperience',p.research_experience,'usceType',p.usce_type,'usceMonths',p.usce_months,'ecfmgStatus',p.ecfmg_status,'trainingStage',p.training_stage)) else '{}'::jsonb end
 from public.profiles p where p.id=p_owner
$$;
revoke all on function public.applicant_feedback_context(uuid) from public,anon,authenticated;


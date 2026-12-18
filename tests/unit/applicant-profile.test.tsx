import {expect,it} from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import ApplicantProfileFields from "@/components/ApplicantProfileFields";
import {LocaleProvider} from "@/components/LocaleProvider";
import {parseApplicantProfile,EMPTY_PROFILE} from "@/lib/profile/validation";
import {buildAnalyzeAnswerPrompt} from "@/lib/ai/prompts";
it("permits skipping all sensitive fields",()=>expect(parseApplicantProfile(new FormData())).toEqual(EMPTY_PROFILE));
it("normalizes specialties, preserves slot index for Other and rejects duplicates/over-limit",()=>{
 const f=new FormData();f.append("specialties","");f.append("specialties","other");f.append("specialties","Internal Medicine");f.set("specialtyOther1","Custom specialty");
 expect(parseApplicantProfile(f)?.specialties).toEqual(["Custom specialty","Internal Medicine"]);
 f.set("specialtyOther1","internal medicine");expect(parseApplicantProfile(f)).toBeNull();
 f.append("specialties","Pediatrics");expect(parseApplicantProfile(f)).toBeNull();
});
it.each(["1.5","301","0","NaN"])("rejects invalid Step2 %s",score=>{
 const f=new FormData();f.set("step2Ck",score);expect(parseApplicantProfile(f)).toBeNull();
});
it("accepts scores without assigning pass/fail or eligibility",()=>{
 const f=new FormData();f.set("step2Ck","250");f.set("step3","230");f.set("step1Status","pass");f.set("contactEmail","contact@example.test");
 expect(parseApplicantProfile(f)).toMatchObject({step2_ck:250,step3:230,step1_status:"pass",use_profile_context:false});
});
it.each(["en","zh-Hant"] as const)("renders optional fields and email prefill in %s",locale=>{
 const html=renderToStaticMarkup(<LocaleProvider locale={locale}><ApplicantProfileFields accountEmail="account@example.test"/></LocaleProvider>);
 expect(html).toContain('value="account@example.test"');expect(html).toContain('name="step3"');expect(html).toContain('name="useProfileContext"');
 expect(html).toContain(locale==="en"?"Applicant profile (optional)":"申請者資料（選填）");
});
it("does not refill a deliberately cleared contact email",()=>{
 const html=renderToStaticMarkup(<ApplicantProfileFields profile={{contact_email:null,applicant_profile_saved:true}} accountEmail="account@example.test"/>);
 expect(html).not.toContain('value="account@example.test"');
});
it("frames optional background as data, not scoring or replacement facts",()=>{
 const p=buildAnalyzeAnswerPrompt({questionEn:"Why this specialty?",answerBody:"I enjoy teamwork.",language:"en",maxOutputTokens:100,applicantContext:{step2Ck:250}});
 expect(p.user).toContain('"step2Ck":250');expect(p.system).toContain("never change answer scores");expect(p.system).toContain("unless stated in the answer");
});

it("validates optional USCE, ECFMG and training stage",()=>{
 const f=new FormData();f.set("usceType","mixed");f.set("usceMonths","3");f.set("ecfmgStatus","in_progress");f.set("trainingStage","graduate");
 expect(parseApplicantProfile(f)).toMatchObject({usce_type:"mixed",usce_months:3,ecfmg_status:"in_progress",training_stage:"graduate",use_profile_context:false});
 f.set("usceMonths","1.5");expect(parseApplicantProfile(f)).toBeNull();
 f.set("usceMonths","601");expect(parseApplicantProfile(f)).toBeNull();
 f.set("usceMonths","0");f.set("ecfmgStatus","verified");expect(parseApplicantProfile(f)).toBeNull();
 f.set("ecfmgStatus","");f.set("trainingStage","invalid");expect(parseApplicantProfile(f)).toBeNull();
});

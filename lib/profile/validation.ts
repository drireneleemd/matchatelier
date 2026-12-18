import { canonicalSpecialty } from "./specialties";
export const PROFILE_COLUMNS = "specialties,interview_year,match_year,contact_email,step1_status,step2_ck,step3,img_status,graduation_year,visa_need,prior_residency,research_experience,use_profile_context,applicant_profile_saved,usce_type,usce_months,ecfmg_status,training_stage";
export interface ApplicantProfile {
 specialties: string[]; interview_year: number|null; match_year: number|null; contact_email: string|null;
 step1_status: string|null; step2_ck: number|null; step3: number|null; img_status: string|null;
 graduation_year: number|null; visa_need: string|null; prior_residency: string|null;
 usce_type: string|null; usce_months: number|null; ecfmg_status: string|null; training_stage: string|null;
 research_experience: string|null; use_profile_context: boolean;
}
export const EMPTY_PROFILE: ApplicantProfile = {
 usce_type:null,usce_months:null,ecfmg_status:null,training_stage:null,
 specialties:[],interview_year:null,match_year:null,contact_email:null,step1_status:null,step2_ck:null,step3:null,
 img_status:null,graduation_year:null,visa_need:null,prior_residency:null,research_experience:null,use_profile_context:false
};
export function parseApplicantProfile(form: FormData): ApplicantProfile | null {
 const text=(key:string)=>String(form.get(key)??"").trim();
 const number=(key:string,min:number,max:number)=>{
  const raw=text(key); if(!raw)return null;
  if(!/^\d+$/.test(raw)||!Number.isInteger(Number(raw))||Number(raw)<min||Number(raw)>max)throw Error("invalid");
  return Number(raw);
 };
 const choice=(key:string,values:string[])=>{const value=text(key);if(value&&!values.includes(value))throw Error("invalid");return value||null;};
 try {
  const values=form.getAll("specialties").map(String).map(s=>s.trim());
  if(values.length>3)throw Error("invalid");
  const specialties=values.map((value,index)=>{
   if(!value)return "";
   if(value==="other"){
    const other=text("specialtyOther"+index);
    if(!other||other.length>100||/[\u0000-\u001f]/.test(other))throw Error("invalid");
    return canonicalSpecialty(other)??other;
   }
   const canonical=canonicalSpecialty(value);
   if(!canonical)throw Error("invalid");
   return canonical;
  }).filter(Boolean);
  if(new Set(specialties.map(s=>s.toLowerCase())).size!==specialties.length)throw Error("invalid");
  const email=text("contactEmail");
  if(email&&(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))throw Error("invalid");
  return {
   specialties,interview_year:number("interviewYear",1900,2100),match_year:number("matchYear",1900,2100),
   contact_email:email||null,step1_status:choice("step1Status",["pass","fail","not_taken","pending"]),
   step2_ck:number("step2Ck",1,300),step3:number("step3",1,300),
   img_status:choice("imgStatus",["us_md","us_do","us_img","non_us_img","other"]),
   graduation_year:number("graduationYear",1900,2100),
   visa_need:choice("visaNeed",["none","j1","h1b","unsure","other"]),
   prior_residency:choice("priorResidency",["none","current","completed","partial"]),
   research_experience:choice("researchExperience",["none","some","substantial"]),
   usce_type:choice("usceType",["none","hands_on","observership","mixed","other"]),
   usce_months:number("usceMonths",0,600),
   ecfmg_status:choice("ecfmgStatus",["not_applicable","not_started","in_progress","certified","unsure"]),
   training_stage:choice("trainingStage",["medical_student","graduate","intern","resident","fellow","practicing","other"]),
   use_profile_context:form.get("useProfileContext")==="on"
  };
 }catch{return null;}
}
export function profileError(language:string) {
 return language==="zh-Hant"
 ? "請檢查個人資料：最多三個不重複專科；其他專科需填名稱；電子郵件格式需正確；年份為1900–2100，分數為1–300的整數。"
 : "Check profile fields: up to three unique specialties; name each Other specialty; use a valid email; years must be 1900–2100 and scores whole numbers from 1–300.";
}

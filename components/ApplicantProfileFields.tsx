"use client";
import { useState } from "react";
import { useLocale } from "./LocaleProvider";
import { SPECIALTIES, canonicalSpecialty } from "@/lib/profile/specialties";
import { EMPTY_PROFILE, type ApplicantProfile } from "@/lib/profile/validation";
import { profileCopy } from "@/lib/profile/copy";

export default function ApplicantProfileFields({ profile, accountEmail="" }: {profile?:Partial<ApplicantProfile> & {applicant_profile_saved?:boolean};accountEmail?:string}) {
 const locale=useLocale(), t=profileCopy[locale];
 const [value,setValue]=useState<ApplicantProfile>(()=>({...EMPTY_PROFILE,...profile,contact_email:profile?.applicant_profile_saved ? (profile.contact_email??null) : (profile?.contact_email??accountEmail)}));
 const [search,setSearch]=useState(["","",""]);
 const [slots,setSlots]=useState(()=>Array.from({length:3},(_,i)=>{
  const s=profile?.specialties?.[i]??"";return canonicalSpecialty(s)??(s?"other":"");
 }));
 const [others,setOthers]=useState(()=>Array.from({length:3},(_,i)=>{
  const s=profile?.specialties?.[i]??"";return canonicalSpecialty(s)?"":s;
 }));
 const numeric=(key:"interview_year"|"match_year"|"graduation_year"|"step2_ck"|"step3"|"usce_months",name:string,label:string,max:number,min:number)=>(
  <label key={name} htmlFor={name}>{label}
   <input id={name} name={name} type="number" min={min} max={max} step={1} value={value[key]??""}
    onChange={e=>setValue({...value,[key]:e.target.value===""?null:Number(e.target.value)})}/>
  </label>);
 const select=(key:"step1_status"|"img_status"|"visa_need"|"prior_residency"|"research_experience"|"usce_type"|"ecfmg_status"|"training_stage",name:string,label:string,options:readonly string[])=>(
  <label key={name} htmlFor={name}>{label}
   <select id={name} name={name} value={value[key]??""} onChange={e=>setValue({...value,[key]:e.target.value||null})}>
    <option value="">{t.empty}</option>{options.map(option=><option key={option} value={option}>{t[option as keyof typeof t]}</option>)}
   </select>
  </label>);
 return <fieldset className="applicant-profile">
  <legend>{t.title}</legend><p>{t.privacy}</p><p id="specialties-help">{t.specialties}</p>
  {[0,1,2].map(i=><div key={i}>
   <label htmlFor={"specialtySearch"+i}>{t.search} {i+1}</label>
   <input id={"specialtySearch"+i} type="search" value={search[i]} onChange={e=>setSearch(search.map((s,j)=>j===i?e.target.value:s))}/>
   <label htmlFor={"specialties"+i}>{t.specialties} {i+1}</label>
   <select id={"specialties"+i} name="specialties" aria-describedby="specialties-help" value={slots[i]}
    onChange={e=>setSlots(slots.map((s,j)=>j===i?e.target.value:s))}>
    <option value="">{t.empty}</option>
    {SPECIALTIES.filter(([en,zh])=>en===slots[i]||(en+" "+zh).toLowerCase().includes(search[i].toLowerCase())).map(([en,zh])=>
     <option key={en} value={en}>{locale==="zh-Hant"?zh+" / "+en:en}</option>)}
    <option value="other">{t.other}</option>
   </select>
   {slots[i]==="other"&&<label htmlFor={"specialtyOther"+i}>{t.otherName}
    <input id={"specialtyOther"+i} name={"specialtyOther"+i} maxLength={100} required value={others[i]}
     onChange={e=>setOthers(others.map((s,j)=>j===i?e.target.value:s))}/>
   </label>}
  </div>)}
  {numeric("interview_year","interviewYear",t.interviewYear,2100,1900)}
  {numeric("match_year","matchYear",t.matchYear,2100,1900)}
  <label htmlFor="contactEmail">{t.contactEmail}
   <input id="contactEmail" name="contactEmail" type="email" maxLength={254} autoComplete="email" value={value.contact_email??""}
    onChange={e=>setValue({...value,contact_email:e.target.value||null})}/>
  </label>
  {select("step1_status","step1Status",t.step1Status,["pass","fail","not_taken","pending"])}
  {numeric("step2_ck","step2Ck",t.step2Ck,300,1)}
  {numeric("step3","step3",t.step3,300,1)}
  {select("img_status","imgStatus",t.imgStatus,["us_md","us_do","us_img","non_us_img","other"])}
  {numeric("graduation_year","graduationYear",t.graduationYear,2100,1900)}
  {select("visa_need","visaNeed",t.visaNeed,["none","j1","h1b","unsure","other"])}
  {select("prior_residency","priorResidency",t.priorResidency,["none","current","completed","partial"])}
  {select("research_experience","researchExperience",t.researchExperience,["none","some","substantial"])}
  {select("usce_type","usceType",t.usceType,["none","hands_on","observership","mixed","other"])}
  {numeric("usce_months","usceMonths",t.usceMonths,600,0)}
  {select("ecfmg_status","ecfmgStatus",t.ecfmgStatus,["not_applicable","not_started","in_progress","certified","unsure"])}
  {select("training_stage","trainingStage",t.trainingStage,["medical_student","graduate","intern","resident","fellow","practicing","other"])}
  <label className="checkbox"><input id="useProfileContext" name="useProfileContext" type="checkbox" checked={value.use_profile_context}
   onChange={e=>setValue({...value,use_profile_context:e.target.checked})}/>{t.useProfileContext}</label>
  <p>{t.contextHelp}</p>
  <button type="button" onClick={()=>{setValue({...EMPTY_PROFILE});setSlots(["","",""]);setOthers(["","",""]);setSearch(["","",""]);}}>{t.remove}</button>
 </fieldset>;
}

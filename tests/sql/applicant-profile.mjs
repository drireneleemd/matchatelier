import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
const url=process.env.TEST_DATABASE_URL;if(!url)throw Error("test database required");
const sql=s=>execFileSync("psql",[url,"-X","-qAt","-v","ON_ERROR_STOP=1","-c",s],{encoding:"utf8",stdio:["pipe","pipe","pipe"]}).trim();
const owner=randomUUID(),other=randomUUID();
const user=(id,s)=>"begin;set local role authenticated;set local request.jwt.claim.sub='"+id+"';"+s+";commit;";
sql("insert into auth.users(id,email,email_confirmed_at) values('"+owner+"','profile-"+owner+"@example.test',now()),('"+other+"','profile-"+other+"@example.test',now());insert into public.profiles(id,specialty,contact_email,step2_ck) values('"+owner+"','Internal Medicine','contact@example.test',250)");
assert.equal(sql("select specialties[1] from public.profiles where id='"+owner+"'"),"Internal Medicine");
assert.equal(sql("select public.applicant_feedback_context('"+owner+"')"),"{}");
sql(user(owner,"update public.profiles set usce_type=\'mixed\',usce_months=3,ecfmg_status=\'in_progress\',training_stage=\'graduate\',use_profile_context=true where id='"+owner+"'"));
const context=JSON.parse(sql("select public.applicant_feedback_context('"+owner+"')"));
assert.equal(context.usceType,"mixed");assert.equal(context.usceMonths,3);assert.equal(context.ecfmgStatus,"in_progress");assert.equal(context.trainingStage,"graduate");
assert.equal(context.step2Ck,250);assert.ok(!JSON.stringify(context).includes("@"));
sql(user(other,"update public.profiles set step2_ck=200 where id='"+owner+"'"));
assert.equal(sql("select step2_ck from public.profiles where id='"+owner+"'"),"250");
assert.throws(()=>sql(user(other,"insert into public.profiles(id) values('"+owner+"')")),e=>/row-level security/.test(String(e.stderr)));
assert.equal(sql(user(other,"select count(*) from public.profiles where id='"+owner+"'")),"0");
assert.throws(()=>sql(user(other,"select public.applicant_feedback_context('"+owner+"')")),e=>/permission denied/.test(String(e.stderr)));
for(const change of ["usce_months=-1","usce_months=601","usce_type=\'invalid\'","ecfmg_status=\'verified\'","training_stage=\'invalid\'","step2_ck=301","step3=0","step1_status='unknown'","specialties=array['A','B','C','D']","specialties=array['A','a']"]){
 assert.throws(()=>sql(user(owner,"update public.profiles set "+change+" where id='"+owner+"'")));
}
// New sessions freeze context; later profile edits cannot change it.
sql("insert into public.grants(owner_id,plan_id,source,session_allowance) values('"+owner+"','pilot_free','pilot',1)");
const session=sql(user(owner,"select (public.start_bank_session('profile-context',1)).id"));
const frozen=sql("select applicant_context from public.sessions where id='"+session+"'");
assert.equal(JSON.parse(frozen).step2Ck,250);
sql(user(owner,"update public.profiles set step2_ck=260 where id='"+owner+"'"));
assert.equal(sql("select applicant_context from public.sessions where id='"+session+"'"),frozen);
assert.throws(()=>sql("update public.sessions set applicant_context='{}' where id='"+session+"'"),e=>/immutable_applicant_context/.test(String(e.stderr)));
sql(user(owner,"update public.profiles set specialties='{}',specialty=null,contact_email=null,step2_ck=null,use_profile_context=false where id='"+owner+"'"));
assert.equal(sql("select public.applicant_feedback_context('"+owner+"')"),"{}");
console.log("PASS optional profile: legacy backfill, constraints, owner isolation, opt-in, email exclusion, clearing");

import assert from "node:assert/strict";
import {execFileSync,execFile} from "node:child_process";
import {promisify} from "node:util";
import {randomUUID} from "node:crypto";
const url=process.env.TEST_DATABASE_URL;if(!url)throw Error("test database required");
const sql=s=>execFileSync("psql",[url,"-X","-qAt","-v","ON_ERROR_STOP=1","-c",s],{encoding:"utf8",stdio:["pipe","pipe","pipe"]}).trim();
const user=(id,s)=>"begin;set local role authenticated;set local request.jwt.claim.sub='"+id+"';"+s+";commit;";
const run=promisify(execFile);
const owner=randomUUID(),other=randomUUID();
sql("insert into auth.users(id,email) values('"+owner+"','runtime-"+owner+"@example.test'),('"+other+"','runtime-"+other+"@example.test');insert into public.grants(owner_id,plan_id,source,session_allowance) values('"+owner+"','pilot_free','admin',100)");
const starts=await Promise.all(Array.from({length:8},(_,i)=>run("psql",[url,"-X","-qAt","-v","ON_ERROR_STOP=1","-c",user(owner,"select (public.start_session_v3('concurrent-"+i+"')).id")]).then(r=>r.stdout.trim())));
assert.equal(new Set(starts).size,1);const session=starts[0];
assert.equal(sql("select count(*) from public.free_session_claims where owner_id='"+owner+"'"),"1");
assert.equal(sql("select paid_review from public.session_policy_snapshots where session_id='"+session+"'"),"f");
assert.equal(sql("select count(*) from public.usage_ledger where owner_id='"+owner+"'"),"0");
assert.throws(()=>sql(user(other,"select public.append_session_question('"+session+"',1)")));
assert.throws(()=>sql(user(owner,"select public.append_session_question('"+session+"',1)")));
for(let n=1;n<=7;n++){
 const answer=sql("select id from public.answers where session_id='"+session+"' and position="+n);
 sql("insert into public.audio_attempts(owner_id,session_id,answer_id,object_path,mime,status,selected,duration_ms) values('"+owner+"','"+session+"','"+answer+"','runtime/"+randomUUID()+"','audio/webm','uploaded',true,1000)");
 if(n<7){const next=sql(user(owner,"select (public.append_session_question('"+session+"',"+n+")).id"));assert.equal(sql(user(owner,"select (public.append_session_question('"+session+"',"+n+")).id")),next);}
}
assert.equal(sql("select count(*) from public.answers where session_id='"+session+"'"),"7");
assert.equal(sql("select count(distinct question_version_id) from public.answers where session_id='"+session+"'"),"7");
sql(user(owner,"select public.stop_session_v3('"+session+"')"));
assert.equal(sql("select end_reason from public.recording_sessions where session_id='"+session+"'"),"user_stop");
assert.throws(()=>sql(user(owner,"select public.append_session_question('"+session+"',7)")));
assert.throws(()=>sql("insert into public.reports(owner_id,session_id,summary) values('"+owner+"','"+session+"','{}')"));
sql("update public.sessions set status='completed' where id='"+session+"'");
assert.throws(()=>sql(user(owner,"select public.start_session_v3('second-free')")));
assert.throws(()=>sql(user(owner,"select public.start_bank_session('legacy-bypass',1)")));
assert.equal(sql("select session_allowance from public.grants where owner_id='"+owner+"'"),"100");
sql("insert into public.paid_review_entitlements(owner_id,payment_reference,starts_at,expires_at) values('"+owner+"','synthetic-payment',now()-interval '1 hour',now()+interval '1 day')");
const paid=sql(user(owner,"select (public.start_session_v3('paid')).id"));
assert.equal(sql("select paid_review from public.session_policy_snapshots where session_id='"+paid+"'"),"t");
sql(user(owner,"select public.stop_session_v3('"+paid+"')"));
assert.equal(sql("select status from public.sessions where id='"+paid+"'"),"abandoned");
assert.equal(sql("select count(*) from public.jobs where session_id='"+paid+"'"),"0");
console.log("PASS v3 concurrent Start/resume, one free, admin not paid, seven questions, stop, zero-answer no job, paid snapshot, no credit mutation");

for(const count of [0,1,4,5,7]){
 const id=randomUUID();sql("insert into auth.users(id,email) values('"+id+"','stop-"+id+"@example.test');insert into public.grants(owner_id,plan_id,source,session_allowance) values('"+id+"','pilot_free','pilot',1)");
 const sid=sql(user(id,"select (public.start_session_v3('stop-matrix')).id"));
 for(let pos=1;pos<=count;pos++){
  const aid=sql("select id from public.answers where session_id='"+sid+"' and position="+pos);
  sql("insert into public.audio_attempts(owner_id,session_id,answer_id,object_path,mime,status,selected,duration_ms) values('"+id+"','"+sid+"','"+aid+"','stop/"+randomUUID()+"','audio/webm','uploaded',true,1000)");
  if(pos<count)sql(user(id,"select public.append_session_question('"+sid+"',"+pos+")"));
 }
 sql(user(id,"select public.stop_session_v3('"+sid+"')"));
 assert.equal(sql("select count(*) from public.audio_attempts where session_id='"+sid+"' and selected"),String(count));
 assert.equal(sql("select count(*) from public.free_session_claims where owner_id='"+id+"'"),"1");
}
console.log("PASS stop 0/1/4/5/7 preserves captured answers and lifetime claim");

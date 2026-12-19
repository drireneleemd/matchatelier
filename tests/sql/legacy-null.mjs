import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
const url=process.env.TEST_DATABASE_URL;if(!url)throw Error("test database required");
const sql=s=>execFileSync("psql",[url,"-X","-qAt","-v","ON_ERROR_STOP=1","-c",s],{encoding:"utf8",stdio:["pipe","pipe","pipe"]}).trim();
const user=(id,s)=>"begin;set local role authenticated;set local request.jwt.claim.sub='"+id+"';"+s+";commit;";
const denied=(s,pattern)=>{try{sql(s);assert.fail("expected denial");}catch(e){assert.match(String(e.stderr??e.message),pattern);}};

const owner=randomUUID(),sid=randomUUID();
sql("insert into auth.users(id,email) values('"+owner+"','"+owner+"@example.test');insert into public.sessions(id,owner_id,question_count,idempotency_key,status) values('"+sid+"','"+owner+"',null,'v3-null','in_progress')");
const q=sql("select id from public.question_versions where is_active limit 1");
denied(user(owner,"select public.start_credit_session('v3-null',array['"+q+"']::uuid[])"),/idempotency_conflict/);
denied(user(owner,"select public.start_credit_session('different-key',array['"+q+"']::uuid[])"),/use_session_v3_start/);
denied(user(owner,"select public.start_credit_session('null-input',null)"),/invalid_question_count/);
assert.equal(sql("select count(*) from public.sessions where owner_id='"+owner+"'"),"1");
sql("update public.sessions set status='abandoned' where id='"+sid+"'");
console.log("PASS DISTINCT NULL repair before retire gate: same key, active v3, NULL array, no mutation");

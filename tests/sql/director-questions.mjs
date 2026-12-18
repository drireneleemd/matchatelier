import assert from "node:assert/strict";
import {execFileSync,execFile} from "node:child_process";
import {readFileSync} from "node:fs";
import {randomUUID} from "node:crypto";
import {promisify} from "node:util";
const url=process.env.TEST_DATABASE_URL;if(!url)throw Error("test database required");
const sql=s=>execFileSync("psql",[url,"-X","-qAt","-v","ON_ERROR_STOP=1","-c",s],{encoding:"utf8",stdio:["pipe","pipe","pipe"]}).trim();
const user=(id,s)=>"begin;set local role authenticated;set local request.jwt.claim.sub='"+id+"';"+s+";commit;";
const fails=(s,re)=>assert.throws(()=>sql(s),e=>re.test(String(e.stderr)));
const rows=JSON.parse(readFileSync("data/questions/director-source.json","utf8")).rows.map(([category,question])=>({category,question}));
const literal=x=>"'"+JSON.stringify(x).replaceAll("'","''")+"'::jsonb";
assert.equal(rows.length,254);
assert.equal(sql("select count(*) from public.question_versions where bank_source='director' and is_active"),"253");
assert.equal(sql("select count(distinct category) from public.question_versions where bank_source='director' and is_active"),"14");
assert.equal(sql("select public.import_director_questions("+literal(rows)+")"),"0");
assert.equal(sql("select public.import_director_questions("+literal([...rows].reverse())+")"),"0");
fails("set role authenticated;select public.import_director_questions("+literal(rows)+")",/permission denied/);
fails("set role anon;select public.start_bank_session('anon',1)",/permission denied/);
const owner=randomUUID(),other=randomUUID();
sql("insert into auth.users(id,email,email_confirmed_at) values('"+owner+"','bank-"+owner+"@example.test',now()),('"+other+"','bank-"+other+"@example.test',now());insert into public.profiles(id,specialty) values('"+owner+"','Radiology');insert into public.grants(owner_id,plan_id,source,session_allowance) values('"+owner+"','pilot_free','pilot',1)");
for(let n=1;n<=6;n++){
 const start=user(owner,"select (public.start_bank_session('bank-"+n+"',"+n+")).id");
 const results=await Promise.all(Array.from({length:8},()=>promisify(execFile)("psql",[url,"-X","-qAt","-v","ON_ERROR_STOP=1","-c",start]).then(x=>x.stdout.trim())));
 assert.equal(new Set(results).size,1);
 const id=results[0];
 assert.equal(sql("select count(*)||':'||count(distinct question_category) from public.answers where session_id='"+id+"'"),n+":"+n);
 assert.equal(sql("select reserved_credits from public.usage_reservations where session_id='"+id+"'"),String(n));
 assert.equal(sql("select count(*) from public.answers a join public.question_versions q on q.id=a.question_version_id where a.session_id='"+id+"' and q.specialty_filter is not null"),"0");
 assert.equal(sql(user(other,"select count(*) from public.answers where session_id='"+id+"'")),"0");
 sql(user(owner,"select (public.abandon_credit_session('"+id+"')).id"));
}
fails(user(owner,"select public.start_bank_session('bad',0)"),/invalid_question_count/);
// Version and personalized text survive reimport + profile change + deactivation.
const q=sql("select id from public.question_versions where bank_source='director' and prompt_en like '%{{specialty}}%' limit 1");
const session=sql(user(owner,"select (public.start_credit_session('snapshot',array['"+q+"']::uuid[])).id"));
const before=sql("select question_prompt_en from public.answers where session_id='"+session+"'");
assert.match(before,/Radiology/);assert.doesNotMatch(before,/\{\{/);
sql("update public.profiles set specialty='Pediatrics' where id='"+owner+"'");
assert.equal(sql("select question_prompt_en from public.answers where session_id='"+session+"'"),before);
const slug=sql("select slug from public.question_versions where id='"+q+"'");
assert.equal(sql("select public.import_director_questions("+literal([{id:slug,category:"General",question:"Revised prompt for {{specialty}}"}])+")"),"1");
assert.equal(sql("select public.import_director_questions("+literal([{id:slug,category:"General",question:"Revised prompt for {{specialty}}"}])+")"),"0");
assert.equal(sql("select version from public.question_versions where slug='"+slug+"' and is_active"),"2");
assert.equal(sql(user(owner,"select count(*) from public.question_versions where id='"+q+"'")),"1");
assert.equal(sql("select question_prompt_en from public.answers where session_id='"+session+"'"),before);
fails("update public.question_versions set prompt_en='overwrite' where id='"+q+"'",/immutable_question_version/);
// Authenticated writes are rejected by table privileges before the trigger.
fails(user(owner,"update public.answers set question_prompt_en='forged' where session_id='"+session+"'"),/permission denied for table answers/);
// Privileged writes must independently be rejected by the immutable snapshot trigger.
fails("update public.answers set question_prompt_en='forged' where session_id='"+session+"'",/immutable_question_snapshot/);
assert.equal(sql("select question_prompt_en from public.answers where session_id='"+session+"'"),before);
// Restore bank latest content through the same importer; no version is deleted.
sql("select public.import_director_questions("+literal(rows)+")");
console.log("PASS director bank: 254->253/14, repeat/reordered import, role denial, 1-6 category balance, concurrent start, credit holds, specialty and immutable history");

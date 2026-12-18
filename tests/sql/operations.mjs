import assert from "node:assert/strict";
import {execFileSync,execFile} from "node:child_process";
import {promisify} from "node:util";
import {randomUUID} from "node:crypto";
const url=process.env.TEST_DATABASE_URL;
const sql=q=>execFileSync("psql",[url,"-X","-qAt","-v","ON_ERROR_STOP=1","-c",q],{encoding:"utf8",stdio:["pipe","pipe","pipe"]}).trim();
const race=q=>promisify(execFile)("psql",[url,"-X","-qAt","-v","ON_ERROR_STOP=1","-c",q]);
const owner=randomUUID(),session=randomUUID(),job=randomUUID(),grant=randomUUID(),request=randomUUID(),hold=randomUUID();
sql(`insert into auth.users(id,email) values('${owner}','${owner}@example.test');
insert into public.profiles(id) values('${owner}');
insert into public.sessions(id,owner_id,status) values('${session}','${owner}','submitted');
insert into public.grants(id,owner_id,plan_id,source,session_allowance) values('${grant}','${owner}','pilot_free','pilot',1);
insert into public.usage_reservations(owner_id,grant_id,session_id,idempotency_key) values('${owner}','${grant}','${session}','ops');
insert into public.jobs(id,owner_id,session_id,kind,status,idempotency_key,payload,analysis_failure_count)
values('${job}','${owner}','${session}','analyze_session','failed','ops','{"version":"a2"}',3);
select public.ai_reserve_cost('${hold}','${session}',10000);select public.ai_dispatch_cost('${hold}');`);
const call=(id,action="release")=>`select public.a2_recover_job('${job}','${id}','${action}','${owner}','provider_outage')`;
assert.throws(()=>sql("set role authenticated;select public.a2_queue_health()"));
assert.throws(()=>sql("set role authenticated;"+call(request)));
assert.ok(JSON.parse(sql("select public.a2_queue_health()")).failed>=1);
await Promise.all(Array.from({length:12},()=>race(call(request))));
assert.equal(sql(`select count(*) from public.audit_events where id='${request}'`),"1");
assert.equal(sql(`select count(*) from public.usage_ledger l join public.usage_reservations r on r.id=l.reservation_id where r.session_id='${session}' and l.entry_type='release'`),"1");
assert.equal(sql(`select status from public.jobs where id='${job}'`),"cancelled");
assert.equal(sql(`select charged_microusd from public.ai_cost_holds where id='${hold}'`),"10000");
assert.throws(()=>sql(call(request,"retry")));
assert.throws(()=>sql(call(randomUUID(),"retry")));
// Failure in the audit insert rolls back cancellation AND allowance release.
const rollbackJob=randomUUID(),rollbackSession=randomUUID();
sql(`insert into public.sessions(id,owner_id,status) values('${rollbackSession}','${owner}','submitted');
insert into public.usage_reservations(owner_id,grant_id,session_id,idempotency_key) values('${owner}','${grant}','${rollbackSession}','rollback');
insert into public.jobs(id,owner_id,session_id,kind,status,idempotency_key,payload) values('${rollbackJob}','${owner}','${rollbackSession}','analyze_session','failed','rollback','{"version":"a2"}');
create function public.reject_recovery_test() returns trigger language plpgsql as $$ begin if new.event_type='a2_job_recovery' then raise exception 'fixture'; end if;return new;end $$;
create trigger reject_recovery_test before insert on public.audit_events for each row execute function public.reject_recovery_test();`);
assert.throws(()=>sql(`select public.a2_recover_job('${rollbackJob}','${randomUUID()}','release','${owner}','provider_outage')`));
assert.equal(sql(`select status from public.jobs where id='${rollbackJob}'`),"failed");
assert.equal(sql(`select status from public.usage_reservations where session_id='${rollbackSession}'`),"reserved");
sql("drop trigger reject_recovery_test on public.audit_events;drop function public.reject_recovery_test()");
sql(`update public.jobs set status='queued',available_at=now()-interval '16 minutes' where id='${rollbackJob}'`);
assert.ok(JSON.parse(sql("select public.a2_queue_health()")).overdue>=1);
sql(`update public.jobs set status='cancelled' where id='${rollbackJob}'`);
console.log("PASS recovery service isolation, 12-way idempotency, terminal cancellation, retained spend, rollback and queue-age alarm");

const take=randomUUID(),answer=randomUUID(),retryJob=randomUUID();
sql(`update public.sessions set status='submitted' where id='${rollbackSession}';
insert into public.answers(id,owner_id,session_id,position,question_version_id)
select '${answer}','${owner}','${rollbackSession}',1,id from public.question_versions limit 1;
insert into public.audio_attempts(id,owner_id,session_id,answer_id,object_path,mime,status,selected,expires_at,duration_ms,stopped_at)
values('${take}','${owner}','${rollbackSession}','${answer}','synthetic/ops.webm','audio/webm','uploaded',true,now()+interval '1 day',1000,now());
insert into public.jobs(id,owner_id,session_id,kind,status,idempotency_key,payload,attempt_count)
values('${retryJob}','${owner}','${rollbackSession}','transcribe_audio','failed','retry-ops',jsonb_build_object('attemptId','${take}'),3);`);
const retryRequest=randomUUID();
const retryCall=id=>`select public.a2_recover_job('${retryJob}','${id}','retry','${owner}','provider_outage')`;
await Promise.all(Array.from({length:12},()=>race(retryCall(retryRequest))));
assert.equal(sql(`select attempt_count||':'||transcription_attempt_limit from public.jobs where id='${retryJob}'`),"3:6");
assert.equal(sql(`select count(*) from public.audit_events where id='${retryRequest}'`),"1");
let claimed=JSON.parse(sql("select row_to_json(j) from public.a2_claim_transcription(300) j"));
assert.equal(claimed.id,retryJob);assert.equal(claimed.attempt_count,4);
sql(`select public.a2_finish_job('${retryJob}','${claimed.lease_token}','provider_outage',true)`);
assert.equal(sql(`select status from public.jobs where id='${retryJob}'`),"queued");
sql(`update public.jobs set status='failed',attempt_count=6 where id='${retryJob}'`);
sql(retryCall(randomUUID()));
assert.equal(sql(`select transcription_attempt_limit from public.jobs where id='${retryJob}'`),"9");
sql(`update public.jobs set status='failed',attempt_count=9 where id='${retryJob}'`);
assert.throws(()=>sql(retryCall(randomUUID())));
sql(`update public.jobs set status='cancelled' where id='${retryJob}'`);
console.log("PASS audited 12-way retry, monotonic attempts, extended retry finish, bounded two manual recoveries");

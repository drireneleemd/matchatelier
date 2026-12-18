import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
const exec=promisify(execFile),url=process.env.TEST_DATABASE_URL;
if(!url || !/^postgres(ql)?:\/\/[^/]+@(localhost|127\.0\.0\.1):/.test(url)) throw new Error("Require isolated loopback database");
async function q(sql){const {stdout}=await exec("psql",[url,"-X","-q","-t","-A","-v","ON_ERROR_STOP=1","-c",sql]);return stdout.trim();}
const owner=randomUUID(),sid=randomUUID(),answer=randomUUID(),attempt=randomUUID();
await q(`insert into sessions values('${sid}','${owner}','in_progress');
insert into answers values('${answer}','${owner}','${sid}',1);
insert into recording_sessions(session_id,owner_id,consent_version) values('${sid}','${owner}','synthetic');
insert into audio_attempts(id,owner_id,session_id,answer_id,object_path,mime,status,selected,duration_ms) values('${attempt}','${owner}','${sid}','${answer}','${attempt}','audio/webm','uploaded',true,60000);
update jobs set status='failed' where status in ('running','queued');`);
await q(`select a2_enqueue_job('${sid}','analyze_session','analysis:${sid}','{}');`);
const job=await q(`select a2_enqueue_job('${sid}','transcribe_audio','worker:${attempt}','{"attemptId":"${attempt}"}');`);
const j=JSON.parse(await q("select row_to_json(j) from a2_claim_transcription(300) j;"));
assert.equal(j.id,job);assert.equal(j.kind,"transcribe_audio");
assert.equal(await q(`select a2_prepare_transcription_cost('${job}','${randomUUID()}',200000);`),"f");
const race=await Promise.all(Array.from({length:8},()=>q(`select a2_prepare_transcription_cost('${job}','${j.lease_token}',200000);`)));
assert.equal(race.filter(x=>x==="t").length,1);
assert.equal(await q(`select charged_microusd from ai_cost_holds where id='${j.lease_token}';`),"200000");
await q(`select a2_finish_job('${job}','${j.lease_token}','provider_unknown',true);update jobs set available_at=clock_timestamp()-interval '1 second' where id='${job}';`);
const retry=JSON.parse(await q("select row_to_json(j) from a2_claim_transcription(300) j;"));
assert.notEqual(retry.lease_token,j.lease_token);
assert.equal(await q(`select a2_prepare_transcription_cost('${job}','${retry.lease_token}',200000);`),"t");
assert.equal(await q(`select sum(charged_microusd) from ai_cost_holds where session_id='${sid}';`),"400000");
const fallbacks=await Promise.all(Array.from({length:8},()=>q(`select a2_prepare_transcription_fallback_cost('${job}','${retry.lease_token}',200000);`)));
assert.equal(fallbacks.filter(x=>x==="t").length,1);
assert.equal(await q(`select sum(charged_microusd) from ai_cost_holds where session_id='${sid}';`),"600000");
assert.equal(await q(`select a2_prepare_transcription_fallback_cost('${job}','${randomUUID()}',200000);`),"f");
await assert.rejects(q(`set role authenticated;select a2_prepare_transcription_fallback_cost('${job}','${retry.lease_token}',200000);`));
await q(`update audio_attempts set selected=false where id='${attempt}';`);
await assert.rejects(q(`select a2_prepare_transcription_cost('${job}','${retry.lease_token}',200000);`));
assert.equal(await q(`select count(*) from ai_cost_holds where session_id='${sid}';`),"3");
await assert.rejects(q(`set role authenticated;select a2_claim_transcription(300);`));
console.log("PASS transcription-only claim, 8-way single dispatch, stale lease, retry retains unknown cost, retake guard, service-only claim");

const settle=(token,fallback,actual)=>q(`select a2_reconcile_transcription_cost('${job}','${token}',${fallback},${actual});`);
assert.equal(await settle(randomUUID(),false,100),"f");
assert.equal(await settle(j.lease_token,false,100),"f"); // prior lease cannot refund
assert.equal(await settle(retry.lease_token,false,200001),"f");
assert.equal(await settle(retry.lease_token,false,0),"f");
assert.equal(await settle(retry.lease_token,false,"null"),"f");
assert.equal(await q(`select charged_microusd from ai_cost_holds where id='${retry.lease_token}';`),"200000");
const settlements=await Promise.all(Array.from({length:8},()=>settle(retry.lease_token,false,1860)));
assert.ok(settlements.every(x=>x==="t"));
assert.equal(await settle(retry.lease_token,false,100),"f"); // no different second settlement
assert.equal(await q(`select sum(charged_microusd) from ai_cost_holds where session_id='${sid}';`),"401860");
assert.equal(await settle(retry.lease_token,true,4500),"t");
assert.equal(await settle(retry.lease_token,true,4500),"t");
assert.equal(await q(`select sum(charged_microusd) from ai_cost_holds where session_id='${sid}';`),"206360"); // prior unknown 200000 intact
await assert.rejects(q(`set role authenticated;select a2_reconcile_transcription_cost('${job}','${retry.lease_token}',false,1860);`));
await assert.rejects(q(`set role anon;select a2_reconcile_transcription_cost('${job}','${retry.lease_token}',false,1860);`));
await q(`update jobs set lease_expires_at=clock_timestamp()-interval '1 second' where id='${job}';`);
assert.equal(await settle(retry.lease_token,false,1860),"f");
console.log("PASS duration reconciliation: eight-way idempotence, prior/stale lease, primary/fallback isolation, excess/null/zero rejection, service-only execution");

import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {execFileSync} from "node:child_process";
import {randomUUID} from "node:crypto";
import {describe,it,expect,vi} from "vitest";
import type {SupabaseClient} from "@supabase/supabase-js";
import type {AiProvider} from "@/lib/ai/types";
import {runAnalysisOnce} from "@/lib/analysis/worker";
import {assembleAnalysisReport} from "@/lib/analysis/report";
import FeedbackReport from "@/components/FeedbackReport";
const url=process.env.TEST_DATABASE_URL;
const lit=(value:unknown)=>"'" + (typeof value==="object"?JSON.stringify(value):String(value)).replaceAll("'","''") + "'";
const sql=(query:string)=>execFileSync("psql",[url!,"-X","-qAt","-v","ON_ERROR_STOP=1","-c",query],{encoding:"utf8",stdio:["pipe","pipe","pipe"]}).trim();
const rows=(query:string)=>JSON.parse(sql(`select coalesce(json_agg(x),'[]') from (${query}) x`));
/** SDK-shaped transport shim. All reads and RPCs execute in real migrated PostgreSQL. */
function workerDb():SupabaseClient {
 return {
  rpc:async(name:string,args:Record<string,unknown>)=>{
   try {
    const call=`public.${name}(${Object.entries(args).map(([key,value])=>key+"=>"+lit(value)).join(",")})`;
    const data=name==="a2_claim_analysis"?rows(`select * from ${call}`):JSON.parse(sql(`select to_json(${call})`)||"null");
    return {data,error:null};
   }catch{return {data:null,error:{message:"synthetic_transport_failure"}};}
  },
  from:(table:string)=>{
   const filters:string[]=[];let order="";
   const run=()=>({data:rows(`select * from public.${table}${filters.length?" where "+filters.join(" and "):""}${order}`),error:null});
   const q={select:()=>q,eq:(column:string,value:unknown)=>{filters.push(column+"="+lit(value));return q;},order:(column:string)=>{order=" order by "+column;return Promise.resolve(run());},then:(resolve:(v:unknown)=>unknown)=>Promise.resolve(run()).then(resolve)};
   return q;
  }
 } as unknown as SupabaseClient;
}
const scores={contentRelevance:5,structureClarity:5,useOfExamples:5,selfAwarenessReflection:5,communication:5};
describe.skipIf(!url)("PostgreSQL synthetic worker-to-report delivery",()=>{
 for(const language of ["en","zh-Hant"] as const)for(const count of [1,2,3,4,5,6])it(`${language}: ${count} confirmed answers to settled rendered report`,async()=>{
  const owner=randomUUID(),session=randomUUID(),grant=randomUUID();
  sql(`insert into auth.users(id,email,email_confirmed_at) values('${owner}','${owner}@example.test',now());
   insert into public.profiles(id,feedback_language) values('${owner}','${language}');
   insert into public.sessions(id,owner_id) values('${session}','${owner}');
   insert into public.recording_sessions(session_id,owner_id,consent_version,consent_at,end_reason,used_ms) values('${session}','${owner}','fixture',now(),'${count===6?"question_cap":"time_cap"}',${count===6?180000:1440000});
   insert into public.grants(id,owner_id,plan_id,source,session_allowance) values('${grant}','${owner}','pilot_free','pilot',1);
   insert into public.usage_reservations(owner_id,grant_id,session_id,idempotency_key,credit_version,reserved_credits) values('${owner}','${grant}','${session}','fixture',2,6);
   insert into public.usage_ledger(owner_id,grant_id,reservation_id,entry_type,quantity,unit) select '${owner}','${grant}',id,'reserve',-6,'question_credit' from public.usage_reservations where session_id='${session}';`);
  for(let pos=1;pos<=6;pos++){
   const answer=randomUUID(),attempt=randomUUID(),transcript=randomUUID();
   sql(`insert into public.answers(id,owner_id,session_id,question_version_id,position) select '${answer}','${owner}','${session}',id,${pos} from public.question_versions order by id limit 1`);
   if(pos>count)continue;
   sql(`insert into public.audio_attempts(id,owner_id,session_id,answer_id,object_path,mime,status,stopped_at,duration_ms,selected,expires_at)
    values('${attempt}','${owner}','${session}','${answer}','synthetic/${attempt}.webm','audio/webm','uploaded',now(),${count===6?30000:720000},true,now()+interval '7 days');
    insert into public.audio_transcripts(id,owner_id,session_id,answer_id,attempt_id,raw_text,provider,model)
    values('${transcript}','${owner}','${session}','${answer}','${attempt}','Um raw source ${pos}','groq','synthetic-fixture');`);
   sql(`begin;set local role authenticated;set local request.jwt.claim.sub='${owner}';select public.a2_confirm_transcript('${transcript}',0,'Confirmed answer ${pos}.');commit;`);
  }
  const job=sql(`begin;set local role authenticated;set local request.jwt.claim.sub='${owner}';select public.a2_request_analysis('${session}');commit;`);
  const settled=()=>Number(sql(`select count(*) from public.usage_ledger where reservation_id in (select id from public.usage_reservations where session_id='${session}') and entry_type='settle'`));
  expect(settled()).toBe(0);
  const feedback={whatWorked:language==="en"?"Clear":"表達清楚",whatToImprove:language==="en"?"Add examples":"增加實例",suggestedReplacementEn:"[Add your own specific example here]",followUpQuestions:["What did you learn?"],scores};
  const provider:AiProvider={name:"synthetic",model:"fixture",analyzeAnswer:vi.fn(async input=>{
   expect(input.language).toBe(language);expect(input.answerBody).toMatch(/^Confirmed answer/);expect(input.answerBody).not.toContain("raw");
   return {data:feedback,usage:{inputTokens:1,outputTokens:1,estimatedCostUsd:0}};
  }),summarizeSession:vi.fn(async input=>{
   expect(input.language).toBe(language);expect(input.items).toHaveLength(count);
   return {data:{overallSummary:language==="en"?"Synthetic summary":"綜合回饋",keyStrengths:[language==="en"?"Clarity":"清楚"],nextSteps:[language==="en"?"Practice":"練習"],scores},usage:{inputTokens:1,outputTokens:1,estimatedCostUsd:0}};
  })};
  const db=workerDb();
  for(let step=0;step<count-(count===6?0:1);step++){
   expect(await runAnalysisOnce(db,provider,10000,1000)).toEqual({kind:"checkpointed"});
   expect(settled()).toBe(0);
   expect(sql(`select count(*) from public.reports where session_id='${session}'`)).toBe("0");
  }
  expect(await runAnalysisOnce(db,provider,10000,1000)).toEqual({kind:"delivered"});
  expect(settled()).toBe(1);
  expect(sql(`select settled_credits from public.usage_reservations where session_id='${session}'`)).toBe(String(count));
  expect(sql(`select sum(quantity) from public.usage_ledger where reservation_id in(select id from public.usage_reservations where session_id='${session}')`)).toBe(String(-count));
  expect(sql(`select count(*) from public.ai_cost_holds where session_id='${session}'`)).toBe(String(count+(count===6?1:0)));
  expect(sql(`select count(*) from public.job_attempts where job_id='${job}' and status='succeeded'`)).toBe(String(count+(count===6?1:0)));
  const row=rows(`select * from public.reports where session_id='${session}'`)[0];
  const report=assembleAnalysisReport(row,rows(`select * from public.analysis_inputs where job_id='${job}' order by position`),rows(`select * from public.answer_feedback where report_id='${row.id}'`),rows(`select * from public.answer_revisions where owner_id='${owner}'`));
  expect(report.answers).toHaveLength(count);
  const html=renderToStaticMarkup(<FeedbackReport report={report}/>);
  expect(html).toContain(count===6?(language==="en"?"Synthetic summary":"綜合回饋"):"Summary is available only after 6 completed answers.");
  expect(report.summary === null).toBe(count<6);
  expect(html).toContain("Recorded delivery metrics");
  expect(html).not.toContain("Um raw source");
  expect(await runAnalysisOnce(db,provider,10000,1000)).toEqual({kind:"idle"});
  expect(provider.analyzeAnswer).toHaveBeenCalledTimes(count);
  expect(provider.summarizeSession).toHaveBeenCalledTimes(count===6?1:0);
  expect(settled()).toBe(1);
 },60000);
});

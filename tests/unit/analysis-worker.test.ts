import { describe, it, expect, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { AiProvider } from "@/lib/ai/types";
import { runAnalysisOnce } from "@/lib/analysis/worker";

const scores={contentRelevance:5,structureClarity:5,useOfExamples:5,selfAwarenessReflection:5,communication:5};
describe("durable analysis synthetic worker",()=>{
 for(const language of ["en","zh-Hant"] as const) {
  it(`checkpoints confirmed-only answers then publishes ${language} without repeat calls`,async()=>{
   const saved: {step:string;result:unknown}[]=[];
   let published=false;
   const rpc=vi.fn(async(name:string,args:Record<string,unknown>)=>{
    if(name==="a2_claim_analysis")return {data:[{id:"job",owner_id:"owner",lease_token:"lease",payload:{language}}],error:null};
    if(name==="a2_checkpoint_analysis")saved.push({step:String(args.p_step),result:args.p_result});
    if(name==="a2_publish_analysis") {published=true;expect(saved).toHaveLength(2);}
    return {data:true,error:null};
   });
   const from=vi.fn((table:string)=>{
    const result=table==="analysis_inputs"?[{answer_id:"answer",question_en:"Why?",confirmed_text:"I helped my team.",raw_text:"DO NOT USE RAW",duration_ms:30000}]:saved;
    const q={select:()=>q,eq:()=>q,order:async()=>({data:result,error:null}),then:(resolve:(v:unknown)=>unknown)=>Promise.resolve({data:result,error:null}).then(resolve)};
    return q;
   });
   const feedback={whatWorked:language==="en"?"Clear":"清楚",whatToImprove:language==="en"?"Add detail":"增加細節",suggestedReplacementEn:"I helped my team.",followUpQuestions:["How?"],scores};
   const provider:AiProvider={name:"synthetic",model:"fixture",analyzeAnswer:vi.fn(async(input)=>{
    expect(input.answerBody).toBe("I helped my team.");expect(input.language).toBe(language);
    return {data:feedback,usage:{inputTokens:1,outputTokens:1,estimatedCostUsd:0}};
   }),summarizeSession:vi.fn(async()=>({data:{overallSummary:language==="en"?"Clear answer":"回答清楚",keyStrengths:["Clarity"],nextSteps:["Practice"],scores},usage:{inputTokens:1,outputTokens:1,estimatedCostUsd:0}}))};
   const db={rpc,from} as unknown as SupabaseClient;
   expect(await runAnalysisOnce(db,provider,10000,1000)).toEqual({kind:"checkpointed"});
   expect(published).toBe(false);
   expect(await runAnalysisOnce(db,provider,10000,1000)).toEqual({kind:"delivered"});
   expect(provider.analyzeAnswer).toHaveBeenCalledTimes(1);
   expect(provider.summarizeSession).toHaveBeenCalledTimes(1);
   expect(rpc.mock.calls.filter(([name])=>name==="a2_reserve_analysis_cost")).toHaveLength(2);
  });
 }
 it("does not call provider when atomic reserve is rejected",async()=>{
  const call=vi.fn();
  const q={select:()=>q,eq:()=>q,order:async()=>({data:[{answer_id:"a"}],error:null}),then:(resolve:(v:unknown)=>unknown)=>Promise.resolve({data:[],error:null}).then(resolve)};
  const rpc=vi.fn(async(name:string)=>name==="a2_claim_analysis"?{data:[{id:"j",owner_id:"o",lease_token:"t",payload:{}}],error:null}:name==="a2_reserve_analysis_cost"?{data:null,error:{message:"cap"}}:{data:true,error:null});
  expect(await runAnalysisOnce({rpc,from:()=>q} as unknown as SupabaseClient,{name:"synthetic",model:"fixture",analyzeAnswer:call,summarizeSession:call},10000,1000)).toEqual({kind:"failed"});
  expect(call).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledWith("a2_fail_analysis",{p_job:"j",p_token:"t"});
 });
});

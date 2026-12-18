import {describe,it,expect,vi} from "vitest";
import {createHash} from "node:crypto";
import {createTranscriptionProvider,createTranscriptionFallback} from "@/lib/transcription/provider";
import {processTranscriptionJob} from "@/lib/transcription/worker";
import {TranscriptionError} from "@/lib/transcription/types";
const job={id:"job",ownerId:"owner",sessionId:"session",token:"lease",attemptId:"take"};
function ports() {return {
 load:vi.fn(async()=>({audio:new Blob(["audio"],{type:"audio/webm"}),filename:"answer.webm",
 digest:createHash("sha256").update("audio").digest("hex"),durationMs:1000})),
 authorize:vi.fn(async()=>true),publish:vi.fn(async()=>{}),finish:vi.fn(async()=>true)
};}
describe("Groq primary / OpenAI fallback",()=>{
 for(const failure of ["429","500","network","malformed"]) it("falls back once after "+failure,async()=>{
  const fetchFn=vi.fn(async(url:RequestInfo|URL)=>{
   if(String(url).includes("groq")) {
    if(failure==="network") throw new Error("private");
    if(failure==="malformed") return new Response("{}");
    return new Response("private",{status:Number(failure)});
   }
   return new Response(JSON.stringify({text:"um preserved"}));
  });
  const env={GROQ_API_KEY:"test",OPENAI_API_KEY:"test"};
  const p=ports();
  expect(await processTranscriptionJob(job,createTranscriptionProvider(env,fetchFn),p,createTranscriptionFallback(env,fetchFn))).toEqual({status:"succeeded"});
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(p.authorize.mock.calls).toEqual([[job],[job,true]]);
  expect(p.publish).toHaveBeenCalledWith(job,expect.objectContaining({provider:"openai",text:"um preserved"}));
 });
 it("does not require OpenAI key on Groq success, including silence",async()=>{
  const env={GROQ_API_KEY:"test"},fetchFn=vi.fn(async()=>new Response('{"text":""}')),p=ports();
  expect(await processTranscriptionJob(job,createTranscriptionProvider(env,fetchFn),p,createTranscriptionFallback(env,fetchFn))).toEqual({status:"succeeded"});
  expect(fetchFn).toHaveBeenCalledTimes(1);
 });
 it("does not call fallback when its independent budget is denied",async()=>{
  const env={GROQ_API_KEY:"test",OPENAI_API_KEY:"test"},fetchFn=vi.fn(async()=>new Response("",{status:429})),p=ports();
  p.authorize.mockImplementationOnce(async()=>true).mockImplementationOnce(async()=>{throw new TranscriptionError("transcription_budget_or_take_unavailable",false)});
  expect(await processTranscriptionJob(job,createTranscriptionProvider(env,fetchFn),p,createTranscriptionFallback(env,fetchFn))).toEqual({status:"failed"});
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(p.publish).not.toHaveBeenCalled();
 });
 it("does not loop when both providers fail",async()=>{
  const env={GROQ_API_KEY:"test",OPENAI_API_KEY:"test"},fetchFn=vi.fn(async()=>new Response("",{status:500})),p=ports();
  expect(await processTranscriptionJob(job,createTranscriptionProvider(env,fetchFn),p,createTranscriptionFallback(env,fetchFn))).toEqual({status:"failed"});
  expect(fetchFn).toHaveBeenCalledTimes(2);
 });
 it("does not fallback for invalid local audio",async()=>{
  const env={GROQ_API_KEY:"test",OPENAI_API_KEY:"test"},fetchFn=vi.fn(),p=ports();
  p.load.mockImplementation(async()=>({audio:new Blob(["audio"],{type:"audio/webm"}),filename:"../invalid",digest:createHash("sha256").update("audio").digest("hex"),durationMs:1000}));
  expect(await processTranscriptionJob(job,createTranscriptionProvider(env,fetchFn),p,createTranscriptionFallback(env,fetchFn))).toEqual({status:"failed"});
  expect(fetchFn).not.toHaveBeenCalled();
 });
});

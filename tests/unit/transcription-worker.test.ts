import { createHash } from "node:crypto";
import { describe,it,expect,vi } from "vitest";
import { processTranscriptionJob,transcriptionCeiling,type TranscriptionWorkerPorts } from "@/lib/transcription/worker";
import { TranscriptionError,type TranscriptionProvider } from "@/lib/transcription/types";
const job={id:"job",sessionId:"session",ownerId:"owner",token:"lease",attemptId:"attempt"};
function setup() {
 const audio=new Blob(["synthetic"],{type:"audio/webm"});
 const ports:TranscriptionWorkerPorts={
  load:vi.fn(async()=>({audio,filename:"recording.webm",digest:createHash("sha256").update("synthetic").digest("hex"),durationMs:60000})),
  authorize:vi.fn(async()=>true),publish:vi.fn(async()=>{}),finish:vi.fn(async()=>true),
 };
 const provider:TranscriptionProvider={name:"openai",model:"gpt-transcribe",
  transcribe:vi.fn(async()=>({text:"um hello",provider:"openai" as const,model:"gpt-transcribe",requestId:null}))};
 return {ports,provider};
}
describe("budget-fenced transcription worker",()=>{
 it("authorizes before provider and publishes verbatim",async()=>{
  const {ports,provider}=setup();
  expect(await processTranscriptionJob(job,provider,ports)).toEqual({status:"succeeded"});
  expect(vi.mocked(ports.authorize).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(provider.transcribe).mock.invocationCallOrder[0]);
  expect(ports.publish).toHaveBeenCalledWith(job,expect.objectContaining({text:"um hello"}));
  expect(ports.finish).not.toHaveBeenCalled();
 });
 it("stale lease never calls provider",async()=>{
  const {ports,provider}=setup();vi.mocked(ports.authorize).mockResolvedValue(false);
  expect(await processTranscriptionJob(job,provider,ports)).toEqual({status:"stale"});
  expect(provider.transcribe).not.toHaveBeenCalled();expect(ports.publish).not.toHaveBeenCalled();
 });
 it("budget denial never calls provider",async()=>{
  const {ports,provider}=setup();vi.mocked(ports.authorize).mockRejectedValue(new TranscriptionError("budget_denied",false));
  await processTranscriptionJob(job,provider,ports);
  expect(provider.transcribe).not.toHaveBeenCalled();expect(ports.finish).toHaveBeenCalledWith(job,"budget_denied",false);
 });
 it("digest mismatch fails before budget authorization",async()=>{
  const {ports,provider}=setup();const m=await ports.load(job);
  vi.mocked(ports.load).mockResolvedValue({...m,digest:"a".repeat(64)});
  await processTranscriptionJob(job,provider,ports);
  expect(ports.authorize).not.toHaveBeenCalled();expect(provider.transcribe).not.toHaveBeenCalled();
  expect(ports.finish).toHaveBeenCalledWith(job,"transcription_digest_mismatch",false);
 });
 it("provider unknown outcome retries without publishing or releasing cost",async()=>{
  const {ports,provider}=setup();vi.mocked(provider.transcribe).mockRejectedValue(new TranscriptionError("transcription_outcome_unknown",true));
  await processTranscriptionJob(job,provider,ports);
  expect(ports.publish).not.toHaveBeenCalled();expect(ports.finish).toHaveBeenCalledWith(job,"transcription_outcome_unknown",true);
 });
 it("publication loss does not claim success",async()=>{
  const {ports,provider}=setup();vi.mocked(ports.publish).mockRejectedValue(new Error("private transcript must not escape"));
  expect(await processTranscriptionJob(job,provider,ports)).toEqual({status:"failed"});
  expect(ports.finish).toHaveBeenCalledWith(job,"transcription_worker_unavailable",true);
 });
 it("requires an explicit bounded operator cost ceiling",()=>{
  for(const v of [undefined,"0","-1","1000001","1e6","NaN"]) expect(()=>transcriptionCeiling({TRANSCRIPTION_CALL_CEILING_MICROUSD:v})).toThrow();
  expect(transcriptionCeiling({TRANSCRIPTION_CALL_CEILING_MICROUSD:"100000"})).toBe(100000);
 });
});

describe("reported usage worker ordering",()=>{
 it("reconciles explicit usage before publishing and preserves missing usage",async()=>{
  const {ports,provider}=setup();
  ports.reconcile=vi.fn(async()=>{});
  vi.mocked(provider.transcribe).mockResolvedValue({text:"hello",provider:"openai",model:"gpt-transcribe",requestId:null,billedDurationSeconds:59});
  expect(await processTranscriptionJob(job,provider,ports)).toEqual({status:"succeeded"});
  expect(ports.reconcile).toHaveBeenCalledWith(job,expect.objectContaining({billedDurationSeconds:59}),false);
  expect(vi.mocked(ports.reconcile).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(ports.publish).mock.invocationCallOrder[0]);
 });
 it("cannot publish if reported charge exceeds reservation or settlement loses lease",async()=>{
  const {ports,provider}=setup();
  ports.reconcile=vi.fn(async()=>{throw new TranscriptionError("transcription_usage_unreconciled",false);});
  expect(await processTranscriptionJob(job,provider,ports)).toEqual({status:"failed"});
  expect(ports.publish).not.toHaveBeenCalled();
  expect(ports.finish).toHaveBeenCalledWith(job,"transcription_usage_unreconciled",false);
 });
 it("settles only fallback usage after an unknown primary",async()=>{
  const {ports,provider}=setup();
  ports.reconcile=vi.fn(async()=>{});
  const primary:TranscriptionProvider={name:"groq",model:"whisper-large-v3",transcribe:vi.fn(async()=>{throw new TranscriptionError("transcription_outcome_unknown",true);})};
  await processTranscriptionJob(job,primary,ports,()=>provider);
  expect(ports.authorize).toHaveBeenNthCalledWith(2,job,true);
  expect(ports.reconcile).toHaveBeenCalledTimes(1);
  expect(ports.reconcile).toHaveBeenCalledWith(job,expect.objectContaining({provider:"openai"}),true);
 });
});

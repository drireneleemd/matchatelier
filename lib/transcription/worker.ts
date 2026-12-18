import { canFallbackToOpenAi } from "./provider";
import { createHash } from "node:crypto";
import { TranscriptionError, type TranscriptionInput, type TranscriptionProvider, type TranscriptionResult } from "./types";
export interface TranscriptionJob { id:string; ownerId:string; sessionId:string; token:string; attemptId:string; }
export interface WorkerAudio { audio:Blob; filename:string; digest:string; durationMs:number; }
export interface TranscriptionWorkerPorts {
 load(job:TranscriptionJob):Promise<WorkerAudio>;
 authorize(job:TranscriptionJob, fallback?:boolean):Promise<boolean>;
 reconcile?(job:TranscriptionJob,result:TranscriptionResult,fallback:boolean):Promise<void>;
 publish(job:TranscriptionJob,result:TranscriptionResult):Promise<void>;
 finish(job:TranscriptionJob,code:string,retryable:boolean):Promise<boolean>;
}
export function transcriptionCeiling(env:Record<string,string|undefined>):number {
 const raw=env.TRANSCRIPTION_CALL_CEILING_MICROUSD;
 if(!raw||!/^\d{1,7}$/.test(raw)||Number(raw)<1||Number(raw)>1000000)
  throw new TranscriptionError("transcription_ceiling_not_configured",false);
 return Number(raw);
}
export async function processTranscriptionJob(job:TranscriptionJob,provider:TranscriptionProvider,ports:TranscriptionWorkerPorts,fallback?:()=>TranscriptionProvider) {
 try {
  const media=await ports.load(job);
  if(!Number.isFinite(media.durationMs)||media.durationMs<=0||media.durationMs>1802000||
    !media.audio.size||media.audio.size>25000000||!media.digest.match(/^[a-f0-9]{64}$/))
    throw new TranscriptionError("transcription_invalid_media",false);
  const digest=createHash("sha256").update(Buffer.from(await media.audio.arrayBuffer())).digest("hex");
  if(digest!==media.digest) throw new TranscriptionError("transcription_digest_mismatch",false);
  // No external request without current lease + atomic session/app cost authorization.
  if(!await ports.authorize(job)) return {status:"stale" as const};
  const input:TranscriptionInput={audio:media.audio,filename:media.filename};
  let result:TranscriptionResult;
  let usedFallback=false;
  try { result=await provider.transcribe(input); }
  catch(error) {
   if(provider.name!=="groq"||!fallback||!canFallbackToOpenAi(error)) throw error;
   const secondary=fallback();
   // Independent atomic hold; never reuse the dispatched Groq authorization.
   if(!await ports.authorize(job,true)) return {status:"stale" as const};
   usedFallback=true;
   result=await secondary.transcribe(input);
  }
  await ports.reconcile?.(job,result,usedFallback);
  await ports.publish(job,result);
  // Unknown billed amount: keep full dispatched hold, including after success.
  return {status:"succeeded" as const};
 } catch(error) {
  const code=error instanceof TranscriptionError?error.code:"transcription_worker_unavailable";
  const safe=/^[a-z0-9_]{1,80}$/.test(code)?code:"transcription_worker_unavailable";
  const retryable=error instanceof TranscriptionError?error.retryable:true;
  // Never release dispatched/unknown cost, even on timeout or publication loss.
  const finished=await ports.finish(job,safe,retryable);
  return {status:finished?"failed" as const:"stale" as const};
 }
}

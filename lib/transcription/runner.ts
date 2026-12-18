import { durationReservation } from "./billing";
import {transcriptionEnvelope} from "@/lib/ai/bounds";
import { createServiceClient } from "@/lib/supabase/service";
import { createTranscriptionProvider, createTranscriptionFallback } from "./provider";
import { TranscriptionError } from "./types";
import { processTranscriptionJob,transcriptionCeiling,type TranscriptionJob } from "./worker";
export async function runTranscriptionWorker() {
 const env=process.env;
 if(env.A2_TRANSCRIPTION_WORKER_ENABLED!=="true") return {status:"disabled" as const};
 const provider=createTranscriptionProvider();
 const ceiling=transcriptionCeiling(env);
 transcriptionEnvelope(env,ceiling);
 const db=createServiceClient();
 if(!db) throw new Error("transcription_storage_not_configured");
 const {data:jobs,error}=await db.rpc("a2_claim_transcription",{p_lease_seconds:300});
 if(error) throw new Error("transcription_claim_failed");
 const row=jobs?.[0];
 if(!row) return {status:"idle" as const};
 const job:TranscriptionJob={id:String(row.id),ownerId:String(row.owner_id),sessionId:String(row.session_id),
   token:String(row.lease_token),attemptId:String(row.payload?.attemptId)};
 let verifiedDurationMs:number|undefined;
 return processTranscriptionJob(job,provider,{
  async load(j) {
   const {data:a,error}=await db.from("audio_attempts")
    .select("object_path,mime,media_sha256,duration_ms,expires_at,selected,status")
    .eq("id",j.attemptId).eq("owner_id",j.ownerId).eq("session_id",j.sessionId).maybeSingle();
   if(error) throw new TranscriptionError("transcription_storage_unavailable",true);
   if(!a||!a.selected||a.status!=="uploaded"||Date.parse(a.expires_at)<=Date.now())
    throw new TranscriptionError("transcription_take_unavailable",false);
   const {data:blob,error:downloadError}=await db.storage.from("interview-audio").download(a.object_path);
   if(downloadError||!blob) throw new TranscriptionError("transcription_download_failed",true);
   const mime=String(a.mime).split(";")[0];
   verifiedDurationMs=Number(a.duration_ms);
   return {audio:new Blob([blob],{type:mime}),filename:`recording.${mime==="audio/mp4"?"mp4":"webm"}`,
     digest:String(a.media_sha256),durationMs:verifiedDurationMs};
  },
  async authorize(j,fallback=false) {
   if(verifiedDurationMs===undefined) throw new TranscriptionError("transcription_duration_unavailable",false);
   const reservation=durationReservation(verifiedDurationMs,fallback?"openai":provider.name,env);
   const {data,error}=await db.rpc(fallback?"a2_prepare_transcription_fallback_cost":"a2_prepare_transcription_cost",{p_job:j.id,p_token:j.token,p_ceiling:reservation});
   if(error) throw new TranscriptionError("transcription_budget_or_take_unavailable",false);
   return data===true;
  },
  async reconcile(j,result,fallback) {
   if(result.billedDurationSeconds==null) return;
   const rate=Number(env[result.provider==="groq"?"A2_GROQ_MICROUSD_PER_BILLED_SECOND":"A2_OPENAI_MICROUSD_PER_BILLED_SECOND"]);
   const actual=Math.max(result.provider==="groq"?10:1,Math.ceil(result.billedDurationSeconds))*rate;
   if(!Number.isSafeInteger(actual)||actual<=0) throw new TranscriptionError("transcription_usage_invalid",false);
   const {data,error}=await db.rpc("a2_reconcile_transcription_cost",{p_job:j.id,p_token:j.token,p_fallback:fallback,p_actual:actual});
   if(error||data!==true) throw new TranscriptionError("transcription_usage_unreconciled",false);
  },
  async publish(j,result) {
   const {error}=await db.rpc("a2_store_transcript",{p_job:j.id,p_token:j.token,p_attempt:j.attemptId,
     p_text:result.text,p_provider:result.provider,p_model:result.model});
   if(error) throw new TranscriptionError("transcription_publish_failed",true);
  },
  async finish(j,code,retryable) {
   const {data,error}=await db.rpc("a2_finish_job",{p_id:j.id,p_token:j.token,p_error:code,p_retryable:retryable});
   if(error) throw new Error("transcription_finish_failed");
   return data===true;
  }
 },createTranscriptionFallback());
}

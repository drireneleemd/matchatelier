"use server";
import { createClient } from "@/lib/supabase/server";
import { PILOT_RECORDING_READY } from "@/lib/pilot";
import { revalidatePath } from "next/cache";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function client() {
 if (!PILOT_RECORDING_READY) throw new Error("Transcription is not enabled.");
 const db = await createClient();
 if (!db) throw new Error("Transcription unavailable.");
 const {data:{user},error}=await db.auth.getUser();
 if(error || !user?.email_confirmed_at) throw new Error("Authentication required.");
 return db;
}
export async function requestTranscript(sessionId:string,attemptId:string) {
 try {
  if(!uuid.test(sessionId)||!uuid.test(attemptId)) return {ok:false,message:"Invalid recording."};
  const db=await client();
  const {error}=await db.rpc("a2_request_transcription",{p_session:sessionId,p_attempt:attemptId});
  if(error) return {ok:false,message:"Transcription could not be queued. Refresh and check the selected recording."};
  revalidatePath(`/practice/${sessionId}`);
  return {ok:true,message:"Transcription queued. Refresh to check progress."};
 } catch {return {ok:false,message:"We could not prepare your transcript. Please try again."};}
}
export async function confirmTranscript(sessionId:string,id:string,revision:number,text:string) {
 try {
  if(!uuid.test(sessionId)||!uuid.test(id)||!Number.isInteger(revision)||revision<0||typeof text!=="string"||text.length>20000)
   return {ok:false,message:"Invalid transcript."};
  const db=await client();
  // Bind route/session too; SQL independently checks owner, revision and selected take.
  const {data:row,error:readError}=await db.from("audio_transcripts").select("id").eq("id",id).eq("session_id",sessionId).maybeSingle();
  if(readError||!row) return {ok:false,message:"Transcript unavailable."};
  const {error}=await db.rpc("a2_confirm_transcript",{p_id:id,p_revision:revision,p_text:text});
  if(error) return {ok:false,message:"Transcript changed or recording is no longer selected. Refresh before confirming again."};
  revalidatePath(`/practice/${sessionId}`);
  return {ok:true,message:"Transcript confirmed."};
 } catch {return {ok:false,message:"Confirmation unavailable. Your edits are still shown here."};}
}

import type { TranscriptReview } from "@/lib/transcription/review";
import { audioContext } from "@/lib/audio/context";
export async function recordingState(sessionId: string) {
  const { db, userId } = await audioContext();
  const { data: session, error: sessionError } = await db.from("recording_sessions")
    .select("used_ms,end_reason,active_attempt").eq("session_id", sessionId).eq("owner_id", userId).maybeSingle();
  if (sessionError) throw new Error("Could not load recording state");
  const { data, error } = await db.from("audio_attempts").select("id,answer_id,expires_at,duration_ms")
    .eq("session_id", sessionId).eq("owner_id", userId).eq("selected", true).eq("status", "uploaded");
  if (error) throw new Error("Could not load saved recordings");
  const {data: transcripts,error:transcriptError}=await db.from("audio_transcripts")
    .select("id,attempt_id,answer_id,raw_text,confirmed_text,revision").eq("session_id",sessionId).eq("owner_id",userId);
  if(transcriptError) throw new Error("Could not load transcripts");
  const reviews:TranscriptReview[]=(transcripts??[]).flatMap(t=>{
    const a=(data??[]).find(a=>a.id===t.attempt_id);
    return a && Number(a.duration_ms)>0 ? [{
      id:String(t.id),attemptId:String(t.attempt_id),answerId:String(t.answer_id),rawText:String(t.raw_text),
      confirmedText:t.confirmed_text===null?null:String(t.confirmed_text),revision:Number(t.revision),durationMs:Number(a.duration_ms),
    }]:[];
  });
  return { reviews, usedMs: Number(session?.used_ms ?? 0), ended: Boolean(session?.end_reason),
    active: Boolean(session?.active_attempt),
    saved: (data ?? []).map(row => ({ id: String(row.id), answerId: String(row.answer_id), expired: Date.parse(row.expires_at) <= Date.now() })) };
}

import { audioContext } from "@/lib/audio/context";
export async function recordingState(sessionId: string) {
  const { db, userId } = await audioContext();
  const { data: session, error: sessionError } = await db.from("recording_sessions")
    .select("used_ms,end_reason,active_attempt").eq("session_id", sessionId).eq("owner_id", userId).maybeSingle();
  if (sessionError) throw new Error("Could not load recording state");
  const { data, error } = await db.from("audio_attempts").select("id,answer_id,expires_at")
    .eq("session_id", sessionId).eq("owner_id", userId).eq("selected", true).eq("status", "uploaded");
  if (error) throw new Error("Could not load saved recordings");
  return { usedMs: Number(session?.used_ms ?? 0), ended: Boolean(session?.end_reason),
    active: Boolean(session?.active_attempt),
    saved: (data ?? []).map(row => ({ id: String(row.id), answerId: String(row.answer_id), expired: Date.parse(row.expires_at) <= Date.now() })) };
}

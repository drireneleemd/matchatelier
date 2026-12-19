import { NextResponse } from "next/server";
import { audioContext, ownedAttempt } from "@/lib/audio/context";
import { AUDIO_BUCKET, RECORDING_CONSENT_VERSION, validateMedia, isExpired } from "@/lib/audio/contract";
import { inspectAudio } from "@/lib/audio/probe";
import { directorRecordingConfigured, recordingEnabledForUser } from "@/lib/audio/recording-gate";
export const runtime = "nodejs";
function fail() { return NextResponse.json({ error: "Audio operation failed. Retry or contact support; your saved recordings are preserved." }, { status: 400 }); }
export async function POST(request: Request) {
  try {
    // JSON-only, same-origin mutations. No cross-origin credentialed capture.
    if (!request.headers.get("content-type")?.startsWith("application/json") ||
        request.headers.get("origin") !== new URL(request.url).origin) return fail();
    const body = await request.json();
    if (body.op === "consent") {
      if (body.granted !== true || body.version !== RECORDING_CONSENT_VERSION) return fail();
      const { db, userId } = await audioContext();
      const { error } = await db.from("consents").insert({ owner_id: userId, consent_type: "recording", granted: true, policy_version: RECORDING_CONSENT_VERSION });
      if (error) return fail();
      return NextResponse.json({ ok: true });
    }
    if (body.op === "begin") {
      if (!directorRecordingConfigured()) return fail(); // Public A0 remains closed.
      const { db, userId } = await audioContext();
      if (!recordingEnabledForUser(userId)) return fail();
      const { data: consent } = await db.from("consents").select("granted,policy_version").eq("owner_id", userId).eq("consent_type", "recording").order("created_at", { ascending: false }).limit(1).maybeSingle();
      if (!consent?.granted || consent.policy_version !== RECORDING_CONSENT_VERSION) return fail();
      const { data: session } = await db.from("sessions").select("id").eq("id", body.sessionId).eq("owner_id", userId).in("status", ["draft", "in_progress"]).single();
      const { data: grant } = await db.from("usage_reservations").select("id").eq("owner_id", userId).eq("session_id", body.sessionId).eq("status", "reserved").limit(1).maybeSingle();
      const {data:policy}=await db.from("session_policy_snapshots").select("session_id").eq("session_id",body.sessionId).eq("owner_id",userId).maybeSingle();
      if (!session || (!grant && !policy)) return fail();
      const { error: initError } = await db.from("recording_sessions").upsert({ session_id: body.sessionId, owner_id: userId, consent_version: RECORDING_CONSENT_VERSION }, { onConflict: "session_id", ignoreDuplicates: true });
      if (initError) return fail();
      const { data, error } = await db.rpc("audio_begin", { p_owner: userId, p_session: body.sessionId, p_answer: body.answerId, p_mime: body.mime });
      if (error) return fail();
      return NextResponse.json(data);
    }
    const { db, userId, attempt } = await ownedAttempt(body.attemptId);
    if (isExpired(attempt.expires_at) || attempt.status === "deleted") return fail();
    if (body.op === "stop") {
      const { data, error } = await db.rpc("audio_stop", { p_owner: userId, p_attempt: attempt.id });
      return error ? fail() : NextResponse.json(data);
    }
    if (body.op === "upload") {
      validateMedia(body.size, attempt.mime);
      // Response loss after finalize must not strand retained local bytes:
      // return a receipt instead of trying to sign an already finalized take.
      if (attempt.status === "uploaded") return NextResponse.json({ finalized: true });
      if (attempt.status !== "stopped") return fail();
      const { error: reservationError } = await db.rpc("audio_reserve_upload", { p_owner: userId, p_attempt: attempt.id });
      if (reservationError) return fail();
      const { data, error } = await db.storage.from(AUDIO_BUCKET).createSignedUploadUrl(attempt.object_path, { upsert: false });
      return error ? fail() : NextResponse.json({ path: data.path, token: data.token });
    }
    if (body.op === "finalize") {
      if (attempt.status === "uploaded") {
        const { data, error } = await db.rpc("audio_finalize", { p_owner: userId, p_attempt: attempt.id,
          p_measured_ms: attempt.duration_ms, p_digest: attempt.media_sha256 });
        return error ? fail() : NextResponse.json(data);
      }
      if (attempt.status !== "stopped") return fail();
      const { data: blob, error: downloadError } = await db.storage.from(AUDIO_BUCKET).download(attempt.object_path);
      if (downloadError || !blob) return fail();
      validateMedia(blob.size, attempt.mime);
      const inspection = await inspectAudio(blob);
      const { data, error } = await db.rpc("audio_finalize", { p_owner: userId, p_attempt: attempt.id, p_measured_ms: inspection.measuredMs, p_digest: inspection.digest });
      return error ? fail() : NextResponse.json(data);
    }
    return fail();
  } catch { return fail(); }
}

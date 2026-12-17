import { timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { AUDIO_BUCKET } from "@/lib/audio/contract";
import { deleteExpiredAudio } from "@/lib/audio/retention";
export const runtime = "nodejs";
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + (secret ?? ""));
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected))
    return new Response("Unauthorized", { status: 401 });
  const db = createServiceClient();
  if (!db) return new Response("Unavailable", { status: 503 });
  const result = await deleteExpiredAudio({
    async expired(limit) {
      const { data, error } = await db.from("audio_attempts").select("id,object_path").neq("status", "deleted").lt("expires_at", new Date().toISOString()).order("expires_at").limit(limit);
      if (error) throw error;
      return data ?? [];
    },
    async remove(path) { const { error } = await db.storage.from(AUDIO_BUCKET).remove([path]); if (error) throw error; },
    async markDeleted(id) {
      const { error } = await db.from("audio_attempts").update({ status: "deleted", selected: false }).eq("id", id);
      if (error) throw error;
      const { error: auditError } = await db.from("audit_events").insert({ event_type: "audio_retention_deleted", entity_type: "audio_attempt", entity_id: id });
      if (auditError) throw auditError;
    },
    async recordFailure(id) {
      await db.from("audit_events").insert({ event_type: "audio_retention_retry", entity_type: "audio_attempt", entity_id: id });
    },
  });
  return Response.json(result, { status: result.failed ? 503 : 200 });
}

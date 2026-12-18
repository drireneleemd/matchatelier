import { timingSafeEqual } from "node:crypto";
import { createServiceClient } from "@/lib/supabase/service";
import { AUDIO_BUCKET } from "@/lib/audio/contract";
import { deleteExpiredAudio } from "@/lib/audio/retention";
export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const actual = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + (secret ?? ""));
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected))
    return new Response("Unauthorized", { status: 401 });
  if (process.env.AUDIO_RETENTION_ENABLED !== "true") return new Response("Retention not activated", { status: 503 });
  const db = createServiceClient();
  if (!db) return new Response("Unavailable", { status: 503 });
  const result = await deleteExpiredAudio({
    async expired(limit) {
      const { data, error } = await db.from("audio_attempts").select("id,object_path").neq("status", "deleted").lt("expires_at", new Date().toISOString()).order("expires_at").limit(limit);
      if (error) throw error;
      const claimed = [];
      for (const row of data ?? []) {
        const { data: ok, error: claimError } = await db.rpc("audio_claim_deletion", { p_attempt: row.id });
        if (claimError) throw claimError;
        if (ok) claimed.push(row);
      }
      return claimed;
    },
    async remove(path) { const { error } = await db.storage.from(AUDIO_BUCKET).remove([path]); if (error) throw error; },
    async markDeleted(id) {
      const { error } = await db.rpc("audio_mark_deleted", { p_attempt: id });
      if (error) throw error;
    },
    async recordFailure(id) {
      const { error } = await db.from("audit_events").insert({ event_type: "audio_retention_retry", entity_type: "audio_attempt", entity_id: id });
      if (error) throw error;
    },
  });
  const { data: orphans, error: inventoryError } = await db.rpc("audio_orphan_candidates");
  if (inventoryError) return Response.json({ ...result, inventoryFailed: true }, { status: 503 });
  let orphanDeleted = 0;
  for (const row of orphans ?? []) {
    const { error } = await db.storage.from(AUDIO_BUCKET).remove([row.object_path]);
    if (error) result.failed++; else orphanDeleted++;
  }
  const { count, error: backlogError } = await db.from("audio_attempts").select("id", { count: "exact", head: true })
    .neq("status", "deleted").lt("expires_at", new Date().toISOString());
  const { data: orphanBacklog, error: orphanBacklogError } = await db.rpc("audio_orphan_candidates");
  const backlog = count ?? 0;
  const unhealthy = result.failed > 0 || Boolean(backlogError || orphanBacklogError) || backlog > 0 || Boolean(orphanBacklog?.length);
  return Response.json({ ...result, orphanDeleted, backlog, healthy: !unhealthy }, { status: unhealthy ? 503 : 200 });
}

import { ownedAttempt } from "@/lib/audio/context";
import { AUDIO_BUCKET, isExpired } from "@/lib/audio/contract";
export const runtime = "nodejs";
export async function GET(_request: Request, { params }: { params: Promise<{ attemptId: string }> }) {
  try {
    const { attemptId } = await params;
    const { db, attempt } = await ownedAttempt(attemptId);
    if (attempt.status !== "uploaded" || isExpired(attempt.expires_at)) throw new Error("Unavailable");
    const { data, error } = await db.storage.from(AUDIO_BUCKET).download(attempt.object_path);
    if (error || !data) throw new Error("Unavailable");
    return new Response(data, { headers: { "Content-Type": attempt.mime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch { return new Response("Recording unavailable", { status: 404 }); }
}

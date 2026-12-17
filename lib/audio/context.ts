import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
export async function audioContext() {
  const userClient = await createClient();
  if (!userClient) throw new Error("Audio unavailable");
  const { data: { user }, error } = await userClient.auth.getUser();
  if (error || !user?.email_confirmed_at) throw new Error("Authentication required");
  const db = createServiceClient();
  if (!db) throw new Error("Audio unavailable");
  return { db, userId: user.id };
}
export async function ownedAttempt(id: string) {
  const ctx = await audioContext();
  const { data, error } = await ctx.db.from("audio_attempts").select("*").eq("id", id).eq("owner_id", ctx.userId).single();
  if (error || !data) throw new Error("Recording unavailable");
  return { ...ctx, attempt: data };
}

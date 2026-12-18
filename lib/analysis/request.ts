import { createClient } from "@/lib/supabase/server";

/** Authenticated RPC snapshots confirmed inputs; never calls a provider or settles. */
export async function requestAnalysisForUser(sessionId: string) {
  const db = await createClient();
  if (!db) throw new Error("analysis_not_configured");
  const { data: { user }, error: authError } = await db.auth.getUser();
  if (authError || !user) throw new Error("analysis_auth_required");
  const { data, error } = await db.rpc("a2_request_analysis", { p_session: sessionId });
  if (error || !data) throw new Error("analysis_request_unavailable");
  return String(data);
}

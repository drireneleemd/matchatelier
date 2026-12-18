import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getPublicSupabaseConfig } from "@/lib/auth/config";

/** Service-role client (bypasses RLS). Server-only: never import from
 * client components. Returns null when the key is absent so callers can
 * show an honest error instead of fake success. Callers must still
 * verify ownership of every row they touch. */
export function createServiceClient() {
  if (typeof window !== "undefined")
    throw new Error("Service client must never run in the browser.");
  const config = getPublicSupabaseConfig();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!config || !key) return null;
  return createSupabaseClient(config.url, key, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: { fetch: (input, init) => fetch(input, { ...init, signal: init?.signal ?? AbortSignal.timeout(30000) }) },
  });
}

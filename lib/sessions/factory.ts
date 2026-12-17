import { EntitlementService } from "@/lib/entitlements/service";
import { SupabaseEntitlementRepository } from "@/lib/entitlements/supabase";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { SessionService } from "./service";
import { SupabaseSessionRepository } from "./supabase";

/**
 * Wire the session service for a signed-in user (server only).
 * Returns null when the backend is not configured (no Supabase env
 * vars, or no service-role key for entitlement RPCs) so pages can
 * show an honest not-configured state instead of crashing.
 */
export async function createSessionServiceForUser(): Promise<{
  service: SessionService;
  userId: string;
} | null> {
  const supabase = await createClient();
  const serviceClient = createServiceClient();
  if (!supabase || !serviceClient) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const service = new SessionService(
    new SupabaseSessionRepository(supabase),
    new EntitlementService(new SupabaseEntitlementRepository(serviceClient)),
  );
  return { service, userId: user.id };
}

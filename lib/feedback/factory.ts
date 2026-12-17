import { createAiProvider } from "@/lib/ai";
import { createClient } from "@/lib/supabase/server";
import { createServiceClient } from "@/lib/supabase/service";
import { SupabaseSessionRepository } from "@/lib/sessions/supabase";
import { FeedbackService } from "./service";
import { SupabaseFeedbackRepository } from "./supabase";

/**
 * Wire the feedback service for a signed-in user (server only).
 * Returns null when the backend is not configured. AI may still be
 * unconfigured (no OPENAI_API_KEY): the service then reports an
 * honest not_configured state instead of failing.
 */
export async function createFeedbackServiceForUser(): Promise<{
  service: FeedbackService;
  userId: string;
} | null> {
  const supabase = await createClient();
  const serviceClient = createServiceClient();
  if (!supabase || !serviceClient) return null;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const ai = createAiProvider();
  const service = new FeedbackService(
    new SupabaseSessionRepository(supabase),
    new SupabaseFeedbackRepository(serviceClient),
    ai.provider,
    ai.config,
    ai.provider ? null : ai.reason,
  );
  return { service, userId: user.id };
}

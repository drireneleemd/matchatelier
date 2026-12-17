import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** Server-side guard for protected pages (defense in depth with proxy.ts).
 * Redirects to /login when unauthenticated or auth is unconfigured. */
export async function requireUser(nextPath: string) {
  const supabase = await createClient();
  if (!supabase)
    redirect(`/login?error=auth-not-configured&next=${encodeURIComponent(nextPath)}`);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  return { supabase, user };
}

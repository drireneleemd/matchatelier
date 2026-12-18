import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { normalizeLocale } from "./messages";
/** Request-scoped only. Never use service role or a shared user locale cache. */
export const getLocale = cache(async () => {
  const supabase = await createClient();
  if (!supabase) return normalizeLocale(null);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return normalizeLocale(null);
  const { data } = await supabase.from("profiles").select("feedback_language").eq("id", user.id).maybeSingle();
  return normalizeLocale(data?.feedback_language);
});

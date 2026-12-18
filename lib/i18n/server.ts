import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { normalizeLocale } from "./messages";
import { cookies } from "next/headers";
/** Request-scoped only. Never use service role or a shared user locale cache. */
export const getLocale = cache(async () => {
  const supabase = await createClient();
  if (!supabase) { const jar=await cookies(); return normalizeLocale(jar.get("matchatelier_locale")?.value); }
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) { const jar=await cookies(); return normalizeLocale(jar.get("matchatelier_locale")?.value); }
  const { data } = await supabase.from("profiles").select("feedback_language").eq("id", user.id).maybeSingle();
  return normalizeLocale(data?.feedback_language);
});

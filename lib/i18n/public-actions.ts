"use server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
export async function setPublicLocale(formData: FormData) {
  const value = formData.get("locale");
  if (value !== "en" && value !== "zh-Hant") return;
  const jar = await cookies();
  jar.set("matchatelier_locale", value, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });
  const supabase = await createClient();
  if (supabase) {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      const { error } = await supabase.from("profiles").upsert({id:user.id,feedback_language:value},{onConflict:"id"});
      if (error) throw new Error("Could not save language preference.");
    }
  }
  revalidatePath("/");
}

"use server";
import { requireUser } from "@/lib/auth/require-user";
import { validateStory } from "@/lib/stories";
import { revalidatePath } from "next/cache";
export interface StoryState { error?: string; saved?: boolean }
export async function saveStory(_prev: StoryState, form: FormData): Promise<StoryState> {
  const { supabase } = await requireUser("/story");
  const title = String(form.get("title") ?? "");
  const text = String(form.get("text") ?? "");
  const error = validateStory(title, text);
  if (error) return { error };
  const base = Number(form.get("baseRevision"));
  if (!Number.isInteger(base) || base < 0) return { error: "Reload before saving." };
  const { error: saveError } = await supabase.rpc("save_pilot_story", {
    p_story_id: form.get("storyId") || null, p_title: title, p_text: text,
    p_base_revision: base,
  });
  if (saveError) return { error: saveError.message };
  revalidatePath("/story");
  revalidatePath("/dashboard");
  return { saved: true };
}

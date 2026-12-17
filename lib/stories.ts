import type { SupabaseClient } from "@supabase/supabase-js";
export const PILOT_STORY_LIMIT = 1;
export interface StoryView { id: string; title: string; text: string; revision: number }
export function validateStory(title: string, text: string): string | null {
  if (!title.trim() || title.trim().length > 160) return "Use a title of 1–160 characters.";
  if (!text.trim() || text.trim().length > 12000) return "Use story text of 1–12,000 characters.";
  return null;
}
export async function loadStoryBank(client: SupabaseClient, ownerId: string) {
  const { data: grants, error: grantError } = await client.from("grants")
    .select("status,starts_at,expires_at").eq("owner_id", ownerId).eq("source", "pilot");
  if (grantError) throw new Error("Story access could not be loaded.");
  const now = Date.now();
  const allowed = (grants ?? []).some(g =>
    ["active", "exhausted"].includes(g.status) && Date.parse(g.starts_at) <= now &&
    (!g.expires_at || Date.parse(g.expires_at) > now));
  const { data, error } = await client.from("stories").select("id,title")
    .eq("owner_id", ownerId).order("created_at", { ascending: true });
  if (error) throw new Error("Your stories could not be loaded.");
  const stories: StoryView[] = [];
  for (const row of data ?? []) {
    const { data: revision, error: revisionError } = await client.from("story_revisions")
      .select("revision_no,body").eq("owner_id", ownerId).eq("story_id", row.id)
      .order("revision_no", { ascending: false }).limit(1).maybeSingle();
    if (revisionError) throw new Error("Your story could not be loaded.");
    stories.push({ id: row.id, title: row.title,
      text: typeof revision?.body?.text === "string" ? revision.body.text : "",
      revision: revision?.revision_no ?? 0 });
  }
  return { allowed, stories };
}

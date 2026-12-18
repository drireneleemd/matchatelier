import type { Metadata } from "next";
import SettingsForm from "@/components/SettingsForm";
import { requireUser } from "@/lib/auth/require-user";

export const metadata: Metadata = { title: "Account settings — MatchAtelier" };

export default async function Page() {
  const { supabase, user } = await requireUser("/settings");
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if(error) throw new Error("profile_load_failed");
  return (
    <SettingsForm
      profile={profile ?? undefined}
      accountEmail={user.email ?? ""}
      displayName={profile?.display_name ?? ""}
      specialty={profile?.specialty ?? ""}
      feedbackLanguage={profile?.feedback_language ?? "en"}
    />
  );
}

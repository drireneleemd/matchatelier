import type { Metadata } from "next";
import { PROFILE_COLUMNS } from "@/lib/profile/validation";
import SettingsForm from "@/components/SettingsForm";
import { requireUser } from "@/lib/auth/require-user";

export const metadata: Metadata = { title: "Account settings — MatchAtelier" };

export default async function Page() {
  const { supabase, user } = await requireUser("/settings");
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, feedback_language, specialty," + PROFILE_COLUMNS)
    .eq("id", user.id)
    .maybeSingle();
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

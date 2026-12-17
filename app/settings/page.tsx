import type { Metadata } from "next";
import SettingsForm from "@/components/SettingsForm";
import { requireUser } from "@/lib/auth/require-user";

export const metadata: Metadata = { title: "Account settings — MatchAtelier" };

export default async function Page() {
  const { supabase, user } = await requireUser("/settings");
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, feedback_language")
    .eq("id", user.id)
    .maybeSingle();
  return (
    <SettingsForm
      displayName={profile?.display_name ?? ""}
      feedbackLanguage={profile?.feedback_language ?? "en"}
    />
  );
}

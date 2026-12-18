import type { Metadata } from "next";
import { PROFILE_COLUMNS } from "@/lib/profile/validation";
import OnboardingForm from "@/components/OnboardingForm";
import { requireUser } from "@/lib/auth/require-user";
export const metadata: Metadata = { title: "Welcome — MatchAtelier" };
export default async function Page() {
  const {supabase,user}=await requireUser("/onboarding");
  const {data:profile}=await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id",user.id).maybeSingle();
  return <OnboardingForm profile={profile ?? undefined} accountEmail={user.email ?? ""}/>;
}

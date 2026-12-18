import type { Metadata } from "next";
import OnboardingForm from "@/components/OnboardingForm";
import { requireUser } from "@/lib/auth/require-user";
export const metadata: Metadata = { title: "Welcome — MatchAtelier" };
export default async function Page() {
  const {supabase,user}=await requireUser("/onboarding");
  const {data:profile,error}=await supabase.from("profiles").select("*").eq("id",user.id).maybeSingle();
  if(error) throw new Error("profile_load_failed");
  return <OnboardingForm profile={profile ?? undefined} accountEmail={user.email ?? ""}/>;
}

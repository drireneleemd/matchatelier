import type { Metadata } from "next";
import OnboardingForm from "@/components/OnboardingForm";
import { requireUser } from "@/lib/auth/require-user";
export const metadata: Metadata = { title: "Welcome — MatchAtelier" };
export default async function Page() {
  await requireUser("/onboarding");
  return <OnboardingForm />;
}

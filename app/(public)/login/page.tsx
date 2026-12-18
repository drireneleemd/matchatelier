import type { Metadata } from "next";
import AuthForm from "@/components/AuthForm";
import { CoachingCopy } from "@/components/CoachingCopy";
export const metadata: Metadata = { title: "Sign in — MatchAtelier" };
export default async function Page({ searchParams }:
  { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (<>
    {error === "auth-not-configured" &&
      <p role="status" className="card"><CoachingCopy text="Accounts are not configured yet on this deployment. Please check back soon." /></p>}
    <AuthForm mode="login" next={next} />
  </>);
}

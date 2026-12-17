import type { Metadata } from "next";
import AuthForm from "@/components/AuthForm";
import { AUTH_NOT_CONFIGURED_MESSAGE } from "@/lib/auth/config";
export const metadata: Metadata = { title: "Sign in — MatchAtelier" };
export default async function Page({ searchParams }:
  { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  return (<>
    {error === "auth-not-configured" &&
      <p role="status" className="card">{AUTH_NOT_CONFIGURED_MESSAGE}</p>}
    <AuthForm mode="login" next={next} />
  </>);
}

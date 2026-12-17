import type { Metadata } from "next";
import Dashboard from "@/components/Dashboard";
import { requireUser } from "@/lib/auth/require-user";

export const metadata: Metadata = { title: "Dashboard — MatchAtelier" };

export default async function Page() {
  await requireUser("/dashboard");
  return <Dashboard />;
}

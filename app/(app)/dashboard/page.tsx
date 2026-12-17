import type { Metadata } from "next";
import Dashboard, { type DashboardSession } from "@/components/Dashboard";
import { requireUser } from "@/lib/auth/require-user";
import { createSessionServiceForUser } from "@/lib/sessions/factory";

export const metadata: Metadata = { title: "Dashboard — MatchAtelier" };

export default async function Page() {
  await requireUser("/dashboard");
  let sessions: DashboardSession[] = [];
  let loadError: string | null = null;
  const ctx = await createSessionServiceForUser();
  if (!ctx) {
    loadError =
      "Sessions are not configured yet on this deployment. Please check back soon.";
  } else {
    try {
      const recent = await ctx.service.listRecentSessions(ctx.userId, 5);
      sessions = recent.map((s) => ({
        id: s.id,
        status: s.status,
        questionCount: s.questionCount,
        createdAt: s.createdAt.toISOString(),
      }));
    } catch (err) {
      loadError =
        err instanceof Error ? err.message : "Could not load your sessions.";
    }
  }
  return <Dashboard sessions={sessions} loadError={loadError} />;
}

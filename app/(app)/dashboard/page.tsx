import { loadStoryBank } from "@/lib/stories";
import type { Metadata } from "next";
import Dashboard, { type DashboardSession } from "@/components/Dashboard";
import { requireUser } from "@/lib/auth/require-user";
import { createSessionServiceForUser } from "@/lib/sessions/factory";

export const metadata: Metadata = { title: "Dashboard — MatchAtelier" };

export default async function Page() {
  const { supabase, user } = await requireUser("/dashboard");
  let storyCount: number | null = null;
  let storyAllowed = false;
  try {
    const bank = await loadStoryBank(supabase, user.id);
    storyCount = bank.stories.length;
    storyAllowed = bank.allowed;
  } catch { /* Keep full dashboard visible; show unavailable rather than a fake zero. */ }
  let sessions: DashboardSession[] = [];
  const ctx = await createSessionServiceForUser();
  if (ctx) {
    try {
      const recent = await ctx.service.listRecentSessions(ctx.userId, 5);
      sessions = recent.map((s) => ({
        id: s.id,
        status: s.status,
        questionCount: s.questionCount,
        createdAt: s.createdAt.toISOString(),
      }));
    } catch { sessions = []; }
  }
  return <Dashboard sessions={sessions} storyCount={storyCount} storyAllowed={storyAllowed} />;
}

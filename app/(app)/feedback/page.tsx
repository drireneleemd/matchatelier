import type { Metadata } from "next";
import FeedbackPreview from "@/components/FeedbackPreview";
import FeedbackStateView from "@/components/FeedbackStateView";
import { requireUser } from "@/lib/auth/require-user";
import { createFeedbackServiceForUser } from "@/lib/feedback/factory";
import { createSessionServiceForUser } from "@/lib/sessions/factory";

export const metadata: Metadata = {
  title: "Interview Feedback — MatchAtelier",
  description: "Per-answer feedback plus a comprehensive summary of your session.",
};

// Feedback generation runs inline in the retry request (MVP).
export const maxDuration = 300;

export default async function Page() {
  await requireUser("/feedback");
  const sessionCtx = await createSessionServiceForUser();
  const feedbackCtx = await createFeedbackServiceForUser();
  if (!sessionCtx || !feedbackCtx) return <FeedbackPreview />;

  const sessions = await sessionCtx.service.listRecentSessions(
    sessionCtx.userId,
    10,
  );
  const latest = sessions.find((s) =>
    ["submitted", "analyzing", "completed", "failed"].includes(s.status),
  );
  if (!latest) return <FeedbackPreview />;

  const state = await feedbackCtx.service.getFeedbackState(
    feedbackCtx.userId,
    latest.id,
  );
  return <FeedbackStateView sessionId={latest.id} state={state} />;
}

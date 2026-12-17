import type { Metadata } from "next";
import { notFound } from "next/navigation";
import FeedbackStateView from "@/components/FeedbackStateView";
import { requireUser } from "@/lib/auth/require-user";
import { createFeedbackServiceForUser } from "@/lib/feedback/factory";
import { SessionNotFoundError } from "@/lib/sessions/types";

export const metadata: Metadata = {
  title: "Interview Feedback — MatchAtelier",
  description: "Per-answer feedback plus a comprehensive summary of your session.",
};

// Feedback generation runs inline in the retry request (MVP).
export const maxDuration = 300;

export default async function Page({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  await requireUser(`/feedback/${sessionId}`);
  const ctx = await createFeedbackServiceForUser();
  if (!ctx) {
    return (
      <FeedbackStateView
        sessionId={sessionId}
        state={{
          kind: "not_configured",
          message:
            "AI feedback is not configured yet on this deployment. Your answers are saved.",
        }}
      />
    );
  }
  const state = await ctx.service
    .getFeedbackState(ctx.userId, sessionId)
    .catch((err: unknown) => {
      if (err instanceof SessionNotFoundError) notFound();
      throw err;
    });
  return <FeedbackStateView sessionId={sessionId} state={state} />;
}

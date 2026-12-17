import type { Metadata } from "next";
import FeedbackPreview from "@/components/FeedbackPreview";
import { requireUser } from "@/lib/auth/require-user";

export const metadata: Metadata = {
  title: "Interview Feedback — MatchAtelier",
  description: "Per-answer feedback plus a comprehensive summary of your session.",
};

export default async function Page() {
  await requireUser("/feedback");
  return <FeedbackPreview />;
}

import { CoachingCopy } from "@/components/CoachingCopy";
import Link from "next/link";
import { generateFeedback } from "@/app/(app)/feedback/actions";
import type { FeedbackState } from "@/lib/feedback/types";
import FeedbackPreview from "./FeedbackPreview";
import FeedbackReport from "./FeedbackReport";

/** Renders a session's feedback state honestly (B07/B08). */
export default function FeedbackStateView({
  sessionId,
  state,
}: {
  sessionId: string;
  state: FeedbackState;
}) {
  if (state.kind === "ready") return <FeedbackReport report={state.report} />;
  if (state.kind === "not_started") return <FeedbackPreview />;

  const retryable = state.kind === "failed";
  return (
    <>
      <p className="breadcrumb"><CoachingCopy text="Mock Interview › Interview Feedback" /></p>
      <h1><CoachingCopy text="Interview Feedback" /></h1>
      <section className="card" aria-live="polite">
        {state.kind === "processing" ? (
          <>
            <h2><CoachingCopy text="Preparing your feedback…" /></h2>
            <p><CoachingCopy text="Your confirmed answers are queued for analysis. Processing may take several minutes. Refresh this page to check again." /></p>
            <p>
              <Link href={`/feedback/${sessionId}`}><CoachingCopy text="Refresh →" /></Link>
            </p>
          </>
        ) : (
          <>
            <h2>
              <CoachingCopy text={state.kind === "cap_exceeded" ? "Feedback paused" : state.kind === "not_configured" ? "Feedback not available yet" : "Feedback could not be prepared"} />
            </h2>
            <p role="status"><CoachingCopy text={state.kind === "cap_exceeded" ? "Feedback is temporarily paused. Your answers are saved." : state.kind === "not_configured" ? "Your answers are saved. Feedback will be available soon." : "We could not prepare your feedback. Please try again."} /></p>
            {retryable ? (
              <form action={generateFeedback}>
                <input type="hidden" name="sessionId" value={sessionId} />
                <button type="submit" className="button-cta"><CoachingCopy text="Retry feedback" /></button>
              </form>
            ) : null}
            <p>
              <Link href="/dashboard"><CoachingCopy text="Back to dashboard →" /></Link>
            </p>
          </>
        )}
      </section>
    </>
  );
}

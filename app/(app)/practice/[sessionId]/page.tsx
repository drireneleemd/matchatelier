import { recordingEnabledForUser } from "@/lib/audio/recording-gate";
import { getLocale } from "@/lib/i18n/server";
import { coachingNotice, coachingText } from "@/lib/i18n/coaching";
import { CoachingCopy } from "@/components/CoachingCopy";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RecordedSession } from "@/components/RecordedSession";
import { recordingState } from "@/lib/audio/state";
import { requireUser } from "@/lib/auth/require-user";
import { createSessionServiceForUser } from "@/lib/sessions/factory";
import { PILOT_RECORDING_UNAVAILABLE_TEXT } from "@/lib/pilot";
import { isActiveSession } from "@/lib/sessions/state";
import {
  SessionNotFoundError,
  type SessionDetail,
} from "@/lib/sessions/types";

export const metadata: Metadata = { title: "Mock Interview — MatchAtelier" };

// Finishing generates feedback inline in the request (MVP).
export const maxDuration = 300;

const STATUS_TEXT: Record<string, string> = {
  draft: "Not started",
  in_progress: "In progress",
  submitted: "Finished — feedback is being prepared",
  analyzing: "Feedback is being prepared",
  completed: "Feedback ready",
  failed: "Something went wrong preparing feedback",
  abandoned: "Abandoned",
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { sessionId } = await params;
  const { user } = await requireUser(`/practice/${sessionId}`);
  const query = await searchParams;
  const locale = await getLocale();
  const recordingReady = Boolean(user.email_confirmed_at) && recordingEnabledForUser(user.id);
  const error = typeof query.error === "string" ? coachingNotice("en", query.error) : null;

  const ctx = await createSessionServiceForUser();
  if (!ctx) {
    return (
      <section aria-labelledby="session-heading">
        <h1 id="session-heading"><CoachingCopy text="Mock Interview" /></h1>
        <div className="card">
          <p role="status"><CoachingCopy text="Your interview is temporarily unavailable. Please try again later." /></p>
        </div>
      </section>
    );
  }

  let detail: SessionDetail;
  try {
    detail = await ctx.service.getSessionDetail(ctx.userId, sessionId);
  } catch (err) {
    if (err instanceof SessionNotFoundError) notFound();
    throw err;
  }

  const { session, answers, questions, answeredCount } = detail;
  const total = answers.length;
  const editable = isActiveSession(session.status);
  const audio = editable && recordingReady ? await recordingState(session.id) : null;

  return (
    <section aria-labelledby="session-heading">
      <p>
        <Link href="/practice"><CoachingCopy text="← Mock Interview" /></Link>
      </p>
      <h1 id="session-heading"><CoachingCopy text="Full Mock Interview" /></h1>
      <p className="lede" role="status">
        <CoachingCopy text={STATUS_TEXT[session.status] ?? "Something went wrong preparing feedback"} />
        {editable ? null : <> · {answeredCount} <CoachingCopy text="of" /> {total} <CoachingCopy text="questions answered" /></>}
      </p>

      {error ? <p className="form-error" role="alert"><CoachingCopy text={error} notice /></p> : null}

      {editable && !recordingReady ? (
        <p role="status">{!recordingReady ? <CoachingCopy text={PILOT_RECORDING_UNAVAILABLE_TEXT} /> : null} <CoachingCopy text="Existing drafts are preserved." /></p>
      ) : editable ? (
        <RecordedSession unlimited={session.questionCount===null} sessionId={session.id} state={audio!}
          items={answers.map((answer, i) => ({
            id: answer.id, position: answer.position, prompt: questions[i].promptEn,
          }))} />
      ) : (
        <>
          <div
            className="progress"
            role="progressbar"
            aria-label={coachingText(locale, "Questions answered")}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={answeredCount}
          >
            <span
              style={{
                width: total ? `${(answeredCount / total) * 100}%` : "0%",
              }}
            />
          </div>
          <ol className="question-list">
            {answers.map((answer, i) => (
              <li key={answer.id} className="card question-card">
                <h2 lang="en">
                  Q{answer.position}. {questions[i].promptEn}
                </h2>
                <p>
                  {answer.body.trim() ? <span lang="en">{answer.body}</span> : <CoachingCopy text="No answer recorded." />}
                </p>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

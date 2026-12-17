import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SessionAnswers } from "@/components/SessionAnswers";
import { requireUser } from "@/lib/auth/require-user";
import { createSessionServiceForUser } from "@/lib/sessions/factory";
import { PILOT_RECORDING_READY, PILOT_RECORDING_UNAVAILABLE_TEXT } from "@/lib/pilot";
import { isActiveSession } from "@/lib/sessions/state";
import {
  SessionNotFoundError,
  type SessionDetail,
} from "@/lib/sessions/types";
import {
  abandonSession,
  autosaveAnswer,
  completeSession,
  saveAnswer,
} from "../actions";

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
  await requireUser(`/practice/${sessionId}`);
  const query = await searchParams;
  const error = typeof query.error === "string" ? query.error : null;

  const ctx = await createSessionServiceForUser();
  if (!ctx) {
    return (
      <section aria-labelledby="session-heading">
        <h1 id="session-heading">Mock Interview</h1>
        <div className="card">
          <p role="status">
            Sessions are not configured yet on this deployment. Please
            check back soon.
          </p>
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

  return (
    <section aria-labelledby="session-heading">
      <p>
        <Link href="/practice">← Mock Interview</Link>
      </p>
      <h1 id="session-heading">Full Mock Interview</h1>
      <p className="lede" role="status">
        {STATUS_TEXT[session.status] ?? session.status}
        {editable ? null : ` · ${answeredCount} of ${total} questions answered`}
      </p>

      {error ? <p className="form-error" role="alert">{error}</p> : null}

      {editable && !PILOT_RECORDING_READY ? (
        <p role="status">{PILOT_RECORDING_UNAVAILABLE_TEXT} Existing drafts are preserved.</p>
      ) : editable ? (
        <SessionAnswers
          sessionId={session.id}
          items={answers.map((answer, i) => ({
            id: answer.id,
            position: answer.position,
            prompt: questions[i].promptEn,
            body: answer.body,
            revisionCount: answer.revisionCount,
          }))}
          saveAnswer={saveAnswer}
          autosaveAnswer={autosaveAnswer}
          completeSession={completeSession}
          abandonSession={abandonSession}
        />
      ) : (
        <>
          <div
            className="progress"
            role="progressbar"
            aria-label="Questions answered"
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
                <h2>
                  Q{answer.position}. {questions[i].promptEn}
                </h2>
                <p>
                  {answer.body.trim() ? answer.body : "No answer recorded."}
                </p>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

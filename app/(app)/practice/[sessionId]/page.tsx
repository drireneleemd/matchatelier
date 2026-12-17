import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/require-user";
import { createSessionServiceForUser } from "@/lib/sessions/factory";
import { isActiveSession } from "@/lib/sessions/state";
import {
  SessionNotFoundError,
  type SessionDetail,
} from "@/lib/sessions/types";
import { abandonSession, completeSession, saveAnswer } from "../actions";

export const metadata: Metadata = { title: "Mock Interview — MatchAtelier" };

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
  const savedId = typeof query.saved === "string" ? query.saved : null;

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
        {STATUS_TEXT[session.status] ?? session.status} · {answeredCount} of{" "}
        {total} questions answered
      </p>
      <div
        className="progress"
        role="progressbar"
        aria-label="Questions answered"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={answeredCount}
      >
        <span style={{ width: total ? `${(answeredCount / total) * 100}%` : "0%" }} />
      </div>

      {error ? <p className="form-error" role="alert">{error}</p> : null}

      <ol className="question-list">
        {answers.map((answer, i) => (
          <li key={answer.id} className="card question-card">
            <h2>
              Q{answer.position}. {questions[i].promptEn}
            </h2>
            {editable ? (
              <form action={saveAnswer} className="answer-form">
                <input type="hidden" name="sessionId" value={session.id} />
                <input type="hidden" name="answerId" value={answer.id} />
                <label htmlFor={`answer-${answer.id}`}>
                  Your answer
                  {answer.body.trim() ? " (saved)" : ""}
                </label>
                <textarea
                  id={`answer-${answer.id}`}
                  name="body"
                  rows={6}
                  defaultValue={answer.body}
                  placeholder="Type your answer as you would say it…"
                />
                <div className="action-row">
                  <button type="submit" className="button-secondary">
                    Save answer
                  </button>
                  {savedId === answer.id ? (
                    <span className="form-notice" role="status">Saved ✓</span>
                  ) : null}
                </div>
              </form>
            ) : (
              <p>{answer.body.trim() ? answer.body : "No answer recorded."}</p>
            )}
          </li>
        ))}
      </ol>

      {editable ? (
        <div className="card">
          <h2>Finish your session</h2>
          <p>
            Finishing uses your free pilot session and sends your answers
            for feedback. Answer all {total} questions first (
            {answeredCount}/{total} answered).
          </p>
          <form action={completeSession}>
            <input type="hidden" name="sessionId" value={session.id} />
            <button
              type="submit"
              className="button-cta"
              disabled={answeredCount < total}
            >
              Finish session →
            </button>
          </form>
          <form action={abandonSession} className="action-row">
            <input type="hidden" name="sessionId" value={session.id} />
            <button type="submit" className="button-secondary">
              Abandon session
            </button>
          </form>
          <p>Abandoning restores your free pilot session.</p>
        </div>
      ) : null}
    </section>
  );
}

import { recordingEnabledForUser } from "@/lib/audio/recording-gate";
import { getLocale } from "@/lib/i18n/server";
import { coachingNotice, coachingText } from "@/lib/i18n/coaching";
import { CoachingCopy } from "@/components/CoachingCopy";
import type { Metadata } from "next";
import Link from "next/link";
import { randomUUID } from "crypto";
import { RecordingPreflight } from "@/components/RecordingPreflight";
import { requireUser } from "@/lib/auth/require-user";
import {
  PILOT_FULL_SESSION_QUESTION_COUNT,
  PILOT_RECORDING_UNAVAILABLE_TEXT,
  PILOT_SESSION_SCOPE_TEXT,
  UPGRADE_BLOCK_TEXT,
} from "@/lib/pilot";
import { createSessionServiceForUser } from "@/lib/sessions/factory";
import type { PilotState } from "@/lib/sessions/types";
import { abandonSession, startSession } from "./actions";
import { issuePilotGrant } from "@/app/auth/actions";

export const metadata: Metadata = { title: "Mock Interview — MatchAtelier" };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { user } = await requireUser("/practice");
  const params = await searchParams;
  const locale = await getLocale();
  const recordingReady = Boolean(user.email_confirmed_at) && recordingEnabledForUser(user.id);
  const error = typeof params.error === "string" ? coachingNotice("en", params.error) : null;
  const finished = params.finished === "1";
  const abandoned = params.abandoned === "1";

  let state: PilotState | null = null;
  let loadError: string | null = null;
  const ctx = await createSessionServiceForUser();
  if (!ctx) {
    loadError =
      "Sessions are not configured yet on this deployment. Please check back soon.";
  } else {
    try {
      state = await ctx.service.getPilotState(ctx.userId);
      if (state.kind === "no_grant") {
        // Invited after signup? Claim + issue now, then re-read.
        const grant = await issuePilotGrant();
        if (grant.ok) state = await ctx.service.getPilotState(ctx.userId);
      }
    } catch {
      loadError = "Could not load your sessions.";
    }
  }

  return (
    <section aria-labelledby="practice-heading">
      <h1 id="practice-heading"><CoachingCopy text="Mock Interview" /></h1>
      <p className="lede">
        <CoachingCopy text={PILOT_SESSION_SCOPE_TEXT} /> <CoachingCopy text="Per-answer feedback and a comprehensive summary include speech pace and filler-word analysis." />
      </p>

      {error ? <p className="form-error" role="alert"><CoachingCopy text={error} /></p> : null}
      {finished ? (
        <p className="form-notice" role="status"><CoachingCopy text="Session finished. Your feedback will appear under Feedback History." /></p>
      ) : null}
      {abandoned ? (
        <p className="form-notice" role="status"><CoachingCopy text="Session abandoned. Your free pilot session is available again." /></p>
      ) : null}
      {loadError ? (
        <div className="card"><p role="status"><CoachingCopy text={loadError} /></p></div>
      ) : null}

      {state?.kind === "available" ? (
        <div className="card">
          <h2><CoachingCopy text="Your free pilot session" /></h2>
          <p>{Math.round(state.remaining * 6)} <CoachingCopy text="question credits available" /></p>
          <p>
            {!recordingReady ? <CoachingCopy text={PILOT_RECORDING_UNAVAILABLE_TEXT} /> : null}
          </p>
          <RecordingPreflight idempotencyKey={randomUUID()} enabled={recordingReady} availableCredits={Math.round(state.remaining * 6)} startSession={startSession} />
        </div>
      ) : null}

      {state?.kind === "in_progress" ? (
        <div className="card">
          <h2><CoachingCopy text="Session in progress" /></h2>
          <p>
            {state.answeredCount} <CoachingCopy text="of" /> {state.session.questionCount ?? PILOT_FULL_SESSION_QUESTION_COUNT}{" "}
            <CoachingCopy text="questions answered." />
          </p>
          <div
            className="progress"
            role="progressbar"
            aria-label={coachingText(locale, "Questions answered")}
            aria-valuemin={0}
            aria-valuemax={state.session.questionCount ?? PILOT_FULL_SESSION_QUESTION_COUNT}
            aria-valuenow={state.answeredCount}
          >
            <span
              style={{
                width: `${(state.answeredCount / (state.session.questionCount || PILOT_FULL_SESSION_QUESTION_COUNT)) * 100}%`,
              }}
            />
          </div>
          <p className="action-row">
            <Link
              href={`/practice/${state.session.id}`}
              className="button-link button-cta"
            ><CoachingCopy text="Resume session →" /></Link>
          </p>
          <form action={abandonSession}>
            <input type="hidden" name="sessionId" value={state.session.id} />
            <button type="submit" className="button-secondary"><CoachingCopy text="Abandon session" /></button>
          </form>
          <p><CoachingCopy text="Abandoning restores your free pilot session." /></p>
        </div>
      ) : null}

      {state?.kind === "used" ? (
        <div className="card">
          <h2><CoachingCopy text="Pilot session complete" /></h2>
          <p role="status"><CoachingCopy text={UPGRADE_BLOCK_TEXT} /></p>
          <p>
            <Link href="/feedback"><CoachingCopy text="View your feedback →" /></Link>
          </p>
        </div>
      ) : null}

      {state?.kind === "no_grant" ? (
        <div className="card">
          <h2><CoachingCopy text="The pilot is invite-only right now" /></h2>
          <p role="status"><CoachingCopy text="Your account is ready, but pilot sessions are currently offered to a small group of invited testers. If you were selected, make sure you signed up with the email you were invited with, then finish onboarding. Pilot spots are offered through our survey — watch for the next round." /></p>
          <p>
            <Link href="/onboarding"><CoachingCopy text="Go to onboarding →" /></Link>
          </p>
        </div>
      ) : null}
    </section>
  );
}

"use client";
import { useCoachingText } from "@/components/CoachingText";
import Link from "next/link";
import { PILOT_SESSION_LIMIT, PILOT_SESSION_SCOPE_TEXT } from "@/lib/pilot";
import type { SessionStatus } from "@/lib/sessions/types";

export interface DashboardSession {
  id: string;
  status: SessionStatus;
  questionCount: number | null;
  createdAt: string;
}

const STATUS_TEXT: Record<SessionStatus, string> = {
  draft: "Not started",
  in_progress: "In progress — resume to finish your answers",
  submitted: "Finished — feedback is being prepared",
  analyzing: "Feedback is being prepared",
  completed: "Feedback ready",
  failed: "Feedback could not be prepared",
  abandoned: "Abandoned",
};

function formatDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? ""
    : d.toLocaleDateString("en-US", {
        month: "short", day: "numeric", year: "numeric",
      });
}

/** Dashboard matching the CEO-approved mockup. Interview Practice and
 * Recent Sessions read real sessions (B05); with no data they show
 * the honest empty state. No fabricated counts or takeaways. */
export default function Dashboard({
  sessions = [],
  loadError = null,
  storyCount = null,
  storyAllowed = false,
}: {
  sessions?: DashboardSession[];
  loadError?: string | null;
  storyCount?: number | null;
  storyAllowed?: boolean;
}) {
  const t = useCoachingText();
  const completed = sessions.filter((s) =>
    ["submitted", "analyzing", "completed"].includes(s.status),
  ).length;
  const shownCompleted = Math.min(completed, PILOT_SESSION_LIMIT);
  const hasActive = sessions.some((s) =>
    ["draft", "in_progress"].includes(s.status),
  );

  return (
    <>
      <section aria-labelledby="dashboard-heading">
        <h1 id="dashboard-heading">Welcome to MatchAtelier</h1>
        <p className="lede">
          Practice realistic residency interviews, get structured
          feedback, and turn your experiences into clear, compelling
          answers.
        </p>
        <p>
          <Link href="/practice" className="button-link button-cta">
            🎙 {hasActive ? "Resume Mock Interview" : "Start Mock Interview"} →
          </Link>
        </p>
      </section>

      <section className="stat-grid" aria-label="Your progress">
        <article className="card stat-card">
          <h2><span aria-hidden="true">🎙</span> Interview Practice</h2>
          <p>Pilot sessions completed</p>
          <p>{PILOT_SESSION_SCOPE_TEXT}</p>
          <div
            className="progress"
            role="progressbar"
            aria-label="Pilot sessions completed"
            aria-valuemin={0}
            aria-valuemax={PILOT_SESSION_LIMIT}
            aria-valuenow={shownCompleted}
          >
            <span
              style={{
                width: `${(shownCompleted / PILOT_SESSION_LIMIT) * 100}%`,
              }}
            />
          </div>
          <p className="stat-count">
            {shownCompleted} / {PILOT_SESSION_LIMIT}
          </p>
        </article>
        <article className="card stat-card">
          <h2><span aria-hidden="true">▥</span> Audio Analysis</h2>
          <p>Included in your pilot: speech pace and filler-word feedback.</p>
          <div className="progress" aria-hidden="true"><span style={{ width: "0%" }} /></div>
          <p className="stat-count">Recording setup in progress</p>
        </article>
        <article className="card stat-card">
          <h2><span aria-hidden="true">▦</span> Story Bank</h2>
          <p>Save and refine your own experience</p>
          <p className="stat-count">{storyCount === null ? "Unavailable" : `${storyCount} / 1`}</p>
          <Link href="/story">{storyAllowed ? "Open Story Bank →" : "View Story Bank →"}</Link>
          <p>{storyAllowed ? "One saved story included" : "Invited pilot access required"}</p>
        </article>
      </section>

      <section className="card" aria-labelledby="recent-heading">
        <div className="card-header-row">
          <h2 id="recent-heading">◷ Recent Sessions</h2>
          <Link href="/feedback">View All History →</Link>
        </div>
        {loadError ? (
          <p role="status">{loadError}</p>
        ) : (
          <table className="sessions-table">
            <thead>
              <tr>
                <th scope="col">Date</th>
                <th scope="col">Session Type</th>
                <th scope="col">Questions</th>
                <th scope="col">Key Takeaways</th>
                <th scope="col"><span className="visually-hidden">Feedback</span></th>
              </tr>
            </thead>
            <tbody>
              {sessions.length === 0 ? (
                <tr>
                  <td colSpan={5} role="status">
                    No sessions yet — start your pilot session to see it here.
                  </td>
                </tr>
              ) : (
                sessions.map((s) => (
                  <tr key={s.id}>
                    <td>{formatDate(s.createdAt)}</td>
                    <td>🎙 Full Mock Interview</td>
                    <td>{s.questionCount ?? "—"}</td>
                    <td>{STATUS_TEXT[s.status]}</td>
                    <td>
                      {s.status === "in_progress" || s.status === "draft" ? (
                        <Link href={`/practice/${s.id}`}>Resume →</Link>
                      ) : s.status === "abandoned" ? null : (
                        <Link href={`/feedback/${s.id}`}>{t("View Feedback")} →</Link>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </section>
    </>
  );
}

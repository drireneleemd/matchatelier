import Link from "next/link";
import { PILOT_SESSION_LIMIT } from "@/lib/pilot";

/** Dashboard matching the CEO-approved mockup, with honest pilot
 * state: no sessions completed yet, audio/story not live. No
 * fabricated counts. */
export default function Dashboard() {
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
            🎙 Start Mock Interview →
          </Link>
        </p>
      </section>

      <section className="stat-grid" aria-label="Your progress">
        <article className="card stat-card">
          <h2><span aria-hidden="true">🎙</span> Interview Practice</h2>
          <p>Pilot sessions completed</p>
          <div
            className="progress"
            role="progressbar"
            aria-label="Pilot sessions completed"
            aria-valuemin={0}
            aria-valuemax={PILOT_SESSION_LIMIT}
            aria-valuenow={0}
          >
            <span style={{ width: "0%" }} />
          </div>
          <p className="stat-count">0 / {PILOT_SESSION_LIMIT}</p>
        </article>
        <article className="card stat-card">
          <h2><span aria-hidden="true">▥</span> Audio Analysis</h2>
          <p>Sessions with audio insights</p>
          <div className="progress" aria-hidden="true"><span style={{ width: "0%" }} /></div>
          <p className="stat-count">Coming soon</p>
        </article>
        <article className="card stat-card">
          <h2><span aria-hidden="true">▦</span> Story Bank</h2>
          <p>Core themes with example stories</p>
          <div className="progress" aria-hidden="true"><span style={{ width: "0%" }} /></div>
          <p className="stat-count">Coming soon</p>
        </article>
      </section>

      <section className="card" aria-labelledby="recent-heading">
        <div className="card-header-row">
          <h2 id="recent-heading">◷ Recent Sessions</h2>
          <Link href="/feedback">View All History →</Link>
        </div>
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
            <tr>
              <td colSpan={5} role="status">
                No sessions yet — start your pilot session to see it here.
              </td>
            </tr>
          </tbody>
        </table>
      </section>
    </>
  );
}

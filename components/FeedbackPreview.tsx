"use client";
import { useCoachingText } from "@/components/CoachingText";
import Link from "next/link";

const TABS = ["Overall", "Question-by-Question", "Audio", "Environment"];
const SCORE_CATEGORIES = [
  "Content & Relevance",
  "Structure & Clarity",
  "Use of Examples",
  "Self-Awareness & Reflection",
  "Communication (Audio)",
];

/** Feedback layout matching the CEO-approved mockup, as an honest
 * empty state: no sessions exist yet, so no scores or feedback are
 * shown as the user's. The skeleton shows what will appear after
 * the pilot session. */
export default function FeedbackPreview() {
  const t = useCoachingText();
  return (
    <>
      <p className="breadcrumb">{t("Mock Interview › Interview Feedback")}</p>
      <div className="card-header-row">
        <h1>{t("Interview Feedback")}</h1>
        <div className="header-actions">
          <button type="button" className="button-secondary" disabled aria-disabled="true">{t("View Interview Transcript")}</button>
          <Link href="/practice" className="button-link">{t("🎙 Practice Again")}</Link>
        </div>
      </div>

      <p className="empty-banner" role="status">{t("Complete your pilot session to see feedback here. Nothing below is your data yet — it shows the layout your feedback will use.")}</p>

      <section className="card summary-card feedback-summary-preview" aria-labelledby="summary-heading">
        <div>
          <h2 id="summary-heading">{t("◎ Overall Summary")}</h2>
          <p>{t("Your overall summary will appear here after your session, with the main points to strengthen next.")}</p>
        </div>
        <div>
          <h3>{t("Key Strengths")}</h3>
          <p>{t("Your key strengths will be listed here.")}</p>
        </div>
      </section>

      <div className="tabs" role="tablist" aria-label={t("Feedback views")}>
        {TABS.map((tab, i) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={i === 1}
            disabled
            aria-disabled="true"
            className={i === 1 ? "tab tab-active" : "tab"}
          >
            {t(tab)}
          </button>
        ))}
      </div>

      <div className="feedback-grid report-layout">
        <section className="card" aria-labelledby="questions-heading">
          <h2 id="questions-heading">{t("Questions")}</h2>
          <p>{t("Your session questions will appear here.")}</p>
        </section>

        <section className="card" aria-labelledby="answer-heading">
          <h2 id="answer-heading">{t("Your answer & coaching")}</h2>
          <h3>{t("Original Answer")}</h3>
          <p>{t("Your answer will appear here.")}</p>
          <h3>{t("Coach Feedback")}</h3>
          <p>{t("What worked well, what can be improved, and how to adjust will appear here.")}</p>
          <h3>{t("Suggested Replacement")}</h3>
          <p>{t("A suggested stronger version of your answer will appear here.")}</p>
          <h3>{t("Follow-up Questions")}</h3>
          <p>{t("Likely follow-up questions will appear here.")}</p>
        </section>

        <div className="feedback-side">
          <section className="card" aria-labelledby="performance-heading">
            <h2 id="performance-heading">{t("Overall Performance")}</h2>
            <div className="score-ring" aria-label={t("No score yet")}>
              <strong>—</strong>
              <span>/ 10</span>
            </div>
            <ul className="score-list">
              {SCORE_CATEGORIES.map((c) => (
                <li key={c}>{t(c)} <span aria-hidden="true">—</span></li>
              ))}
            </ul>
          </section>
          <section className="card" aria-labelledby="next-steps-heading">
            <h2 id="next-steps-heading">{t("Next Steps")}</h2>
            <p>{t("Your next steps will appear here after your session.")}</p>
            <p>
              <button type="button" disabled aria-disabled="true">{t("🎙 Practice Selected Question")}</button>
            </p>
            <p>
              <button type="button" className="button-secondary" disabled aria-disabled="true">{t("Download Feedback (PDF)")}</button>
            </p>
            <p>
              <button type="button" className="button-secondary" disabled aria-disabled="true">{t("Save Key Takeaways")}</button>
            </p>
          </section>
        </div>
      </div>
    </>
  );
}

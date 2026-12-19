"use client";
import { useLocale } from "@/components/LocaleProvider";
import { sessionPolicyCopy } from "@/lib/sessions/policy-copy";
import { useCoachingText } from "@/components/CoachingText";
import Link from "next/link";
import { overallScore } from "@/lib/ai/schema";
import { SCORE_CATEGORIES } from "@/lib/ai/types";
import type { FeedbackReport as Report } from "@/lib/feedback/types";

const TABS = ["Overall", "Question-by-Question", "Audio", "Environment"];

/** Real feedback report in the CEO-approved mockup layout (B08). */
export default function FeedbackReport({ report }: { report: Report }) {
  const t = useCoachingText();
  const copy=sessionPolicyCopy[useLocale()];
  const summary = !report.comprehensiveLocked && report.answers.length >= 5 ? report.summary : null;
  const overall = summary ? overallScore(summary.scores) : 0;
  return (
    <>
      <p className="breadcrumb">{t("Mock Interview › Interview Feedback")}</p>
      <div className="card-header-row">
        <h1>{t("Interview Feedback")}</h1>
        <div className="header-actions">
          <Link href="/practice" className="button-link">{t("🎙 Practice Again")}</Link>
        </div>
      </div>

      {report.comprehensiveLocked ? <p role="status"><strong>{copy.upgrade}</strong> — {copy.locked}</p> : null}
      {summary ? <section className="card summary-card report-summary" aria-labelledby="summary-heading">
        <div>
          <h2 id="summary-heading">{t("◎ Overall Summary")}</h2>
          <p>{summary.overallSummary}</p>
        </div>
        <div>
          <h3>{t("Key Strengths")}</h3>
          <ul>
            {summary.keyStrengths.map((s) => (
              <li key={s}>✓ {s}</li>
            ))}
          </ul>
        </div>
      </section> : <p role="status">{t("Summary is available only after 5 completed answers. Your per-question feedback is below.")}</p>}

      <div className="tabs" role="tablist" aria-label={t("Feedback views")}>
        {TABS.map((tab, i) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={i === 1}
            disabled={i !== 1}
            aria-disabled={i !== 1}
            className={i === 1 ? "tab tab-active" : "tab"}
          >
            {t(tab)}
          </button>
        ))}
      </div>

      <div className="feedback-grid report-layout">
        <section className="card" aria-labelledby="questions-heading">
          <h2 id="questions-heading">{t("Questions")} ({report.answers.length})</h2>
          <ol className="question-list">
            {report.answers.map((a) => (
              <li key={a.answerId}>
                <a lang="en" href={`#q-${a.position}`}>
                  Q{a.position}. {a.questionEn}
                </a>{" "}
                <span aria-hidden="true">✓</span>
              </li>
            ))}
          </ol>
        </section>

        <div className="feedback-answers">
          {report.answers.map((a) => (
            <section
              key={a.answerId}
              id={`q-${a.position}`}
              className="card"
              aria-labelledby={`q-${a.position}-heading`}
            >
              <h2 lang="en" id={`q-${a.position}-heading`}>
                Q{a.position}. {a.questionEn}
              </h2>
              <h3>{t("Original Answer")}</h3>
              <p lang="en">{a.answerBody}</p>
              {a.delivery ? <section aria-label={t("Recorded delivery metrics")}>
                <p>{t(a.delivery.paceLabel)}: {a.delivery.paceWordsPerMinute.toFixed(1)}. {t("Duration:")} {(a.delivery.durationMs / 1000).toFixed(1)} {t("seconds.")}</p>
                <p>{t(a.delivery.fillerLabel)}: {a.delivery.fillerCount}.</p>
                <p>{t(a.delivery.limitation)} {t("Counts use the raw transcript; coaching uses confirmed transcript revision")} {a.transcriptRevision}.</p>
              </section> : null}
              <h3>{t("Coach Feedback")}</h3>
              <p><strong>{t("What worked well:")}</strong> {a.feedback.whatWorked}</p>
              <p>
                <strong>{t("What can be improved:")}</strong>{" "}
                {a.feedback.whatToImprove}
              </p>
              <h3>{t("Suggested Replacement")}</h3>
              <p lang="en">{a.feedback.suggestedReplacementEn}</p>
              <h3>{t("Follow-up Questions")}</h3>
              <ul>
                {a.feedback.followUpQuestions.map((q) => (
                  <li key={q} lang="en">{q}</li>
                ))}
              </ul>
              <p className="answer-scores">
                {SCORE_CATEGORIES.map(({ key, label }) => (
                  <span key={key}>
                    {t(label)}: {a.feedback.scores[key].toFixed(1)}{" "}
                  </span>
                ))}
              </p>
            </section>
          ))}
        </div>

        {summary ? <div className="feedback-side">
          <section className="card" aria-labelledby="performance-heading">
            <h2 id="performance-heading">{t("Overall Performance")}</h2>
            <div
              className="score-ring"
              aria-label={`${t("Overall score")} ${overall.toFixed(1)} ${t("out of 10")}`}
            >
              <strong>{overall.toFixed(1)}</strong>
              <span>/ 10</span>
            </div>
            <ul className="score-list">
              {SCORE_CATEGORIES.map(({ key, label }) => (
                <li key={key}>
                  {t(label)}{" "}
                  <span>{summary.scores[key].toFixed(1)}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="card" aria-labelledby="next-steps-heading">
            <h2 id="next-steps-heading">{t("Next Steps")}</h2>
            <ul>
              {summary.nextSteps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </section>
        </div> : null}
      </div>
    </>
  );
}

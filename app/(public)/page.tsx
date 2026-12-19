import { CoachingCopy } from "@/components/CoachingCopy";
import Link from "next/link";

const differentiators = [
  { number: "01", title: "Comprehensive + per-answer review", body: "See what worked and what to improve. Comprehensive reports and assessment scores require a paid plan and at least 5 completed, confirmed answers." },
  { number: "02", title: "Discover your stories and strengths", body: "Organize real experiences in your Story Bank. CV/profile-based story and strength discovery is planned, not available in the current pilot." },
  { number: "03", title: "Answer strategy—even for curveballs", body: "Use feedback on structure, examples, and reflection to refine your approach—not memorize a script. Custom-question practice is planned." },
  { number: "04", title: "Your language. Ready-to-use English suggestions.", body: "Choose English or Traditional Chinese coaching, with suggested English phrasing to adapt to your own experience." },
  { number: "05", title: "Start small before a big commitment", body: "Try the invited free pilot before committing to an interview package. Paid pricing has not been announced." },
] as const;

const steps = [
  { number: "01", title: "Set up your practice", body: "Check your microphone and recording consent before you begin." },
  { number: "02", title: "Record your answers", body: "Answer interview questions aloud. Replay, review, or re-record before submitting." },
  { number: "03", title: "Learn and refine", body: "Confirm the transcript, then revisit one improvement in your next attempt." },
] as const;

export default function HomePage() {
  return (
    <div className="landing-page">
      <section className="landing-hero landing-hero-v2" aria-labelledby="hero-heading">
        <div className="landing-hero-copy">
          <p className="eyebrow landing-eyebrow"><CoachingCopy text="RESIDENCY INTERVIEW PRACTICE" /></p>
          <h1 id="hero-heading"><CoachingCopy text="Crush your residency interview." /></h1>
          <p className="landing-lede"><CoachingCopy text="Get personalized feedback, answer strategy, and story development." /></p>
          <div className="landing-cta-row">
            <Link href="/signup" className="button-link landing-primary-cta"><CoachingCopy text="Start practicing" /> <span aria-hidden="true">→</span></Link>
            <Link href="/login" className="landing-secondary-cta"><CoachingCopy text="Sign in" /></Link>
          </div>
        </div>
        <div className="landing-product-visual" aria-label="Illustration of an interview practice session">
          <div className="landing-visual-top"><span className="landing-live-dot" /><CoachingCopy text="YOUR PRACTICE SESSION" /><span className="landing-visual-time"><CoachingCopy text="Question 01" /></span></div>
          <div className="landing-visual-question"><span className="landing-visual-label"><CoachingCopy text="INTERVIEW QUESTION" /></span><p lang="en">Tell me about a challenging clinical experience and what you learned.</p></div>
          <div className="landing-visual-recording"><span className="landing-wave" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></span><span><CoachingCopy text="Your answer, in your own words" /></span><b>● REC</b></div>
          <div className="landing-visual-insights">
            <div><span><CoachingCopy text="SPEAKING PACE" /></span><strong><CoachingCopy text="Measured" /></strong><small><CoachingCopy text="Transcript-based estimate" /></small></div>
            <div><span><CoachingCopy text="ANSWER COACHING" /></span><strong><CoachingCopy text="Specific feedback" /></strong><small><CoachingCopy text="Strengths · next steps" /></small></div>
          </div>
          <p className="landing-reassurance"><CoachingCopy text="Illustrative preview—not a live recording or your results." /></p>
          <div className="landing-visual-foot"><span>MatchAtelier</span><span><CoachingCopy text="Practice → Review → Improve" /></span></div>
        </div>
      </section>

      <section className="landing-audience" aria-label="Who it is for">
        <span className="landing-audience-mark" aria-hidden="true">✳</span>
        <p><strong><CoachingCopy text="For applicants navigating the U.S. residency interview process" /></strong><br/><CoachingCopy text="Especially helpful for IMGs preparing to communicate clearly and confidently in English." /></p>
      </section>

      <section className="landing-differentiators" aria-labelledby="difference-heading">
        <div className="landing-section-heading">
          <p className="eyebrow"><CoachingCopy text="A DIFFERENT WAY TO PREPARE" /></p>
          <h2 id="difference-heading"><CoachingCopy text="More than a list of interview questions." /></h2>
        </div>
        <div className="landing-feature-grid">
          {differentiators.map((item) => (
            <article className="landing-feature" key={item.number}>
              <span className="landing-feature-number">{item.number}</span>
              <h3><CoachingCopy text={item.title} /></h3>
              <p><CoachingCopy text={item.body} /></p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-how" aria-labelledby="how-heading">
        <div className="landing-section-heading">
          <p className="eyebrow"><CoachingCopy text="A SIMPLE PRACTICE LOOP" /></p>
          <h2 id="how-heading"><CoachingCopy text="Practice. Review. Improve." /></h2>
        </div>
        <div className="landing-steps">
          {steps.map((step) => (
            <article key={step.number} className="landing-step">
              <span>{step.number}</span>
              <h3><CoachingCopy text={step.title} /></h3>
              <p><CoachingCopy text={step.body} /></p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-final-cta" aria-labelledby="final-cta-heading">
        <p className="eyebrow"><CoachingCopy text="YOUR NEXT ANSWER STARTS HERE" /></p>
        <h2 id="final-cta-heading"><CoachingCopy text="Ready for your next attempt?" /></h2>
        <p><CoachingCopy text="Current pilot access is invitation-only." /></p>
        <Link href="/signup" className="button-link landing-primary-cta"><CoachingCopy text="Start practicing" /> <span aria-hidden="true">→</span></Link>
        <small><CoachingCopy text="Coaching support, not a Match guarantee." /></small>
      </section>
    </div>
  );
}

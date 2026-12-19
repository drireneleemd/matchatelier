import { CoachingCopy } from "@/components/CoachingCopy";
import Link from "next/link";

const differentiators = [
  { number: "01", title: "Bilingual coaching. English performance.", body: "Get explanations and coaching in English or 繁體中文. Interview questions, your spoken answers, and suggested answer language stay in English." },
  { number: "02", title: "Feedback from your recorded answers.", body: "Review your transcript, speaking pace, and filler-word estimates, then use specific feedback to improve the next attempt." },
  { number: "03", title: "Practice on your schedule.", body: "Choose 1–6 questions for a session. Use question credits instead of committing to a large package of live mock interviews." },
  { number: "04", title: "Build a stronger story bank.", body: "Shape your real experiences into clear, reusable stories. Keep your answers specific, personal, and honest." },
] as const;

const steps = [
  { number: "01", title: "Choose your session", body: "Pick between one and six questions based on what you want to practice today." },
  { number: "02", title: "Record your answers", body: "Answer interview questions aloud. Replay, review, or re-record before submitting." },
  { number: "03", title: "Learn and refine", body: "Review per-answer feedback, speaking insights, and a comprehensive assessment when at least five answers are completed." },
] as const;

export default function HomePage() {
  return (
    <div className="landing-page">
      <section className="landing-hero landing-hero-v2" aria-labelledby="hero-heading">
        <div className="landing-hero-copy">
          <p className="eyebrow landing-eyebrow"><CoachingCopy text="RESIDENCY INTERVIEW PRACTICE" /></p>
          <h1 id="hero-heading"><CoachingCopy text="Practice your residency interview. Get coached in your language." /></h1>
          <p className="landing-lede"><CoachingCopy text="Recorded US residency interview practice with English performance and coaching in English or Traditional Chinese." /></p>
          <div className="landing-cta-row">
            <Link href="/signup" className="button-link landing-primary-cta"><CoachingCopy text="Start practicing" /> <span aria-hidden="true">→</span></Link>
            <Link href="/login" className="landing-secondary-cta"><CoachingCopy text="Sign in" /></Link>
          </div>
          <p className="landing-reassurance"><CoachingCopy text="Built with international medical graduates in mind. Practice at your own pace, one question at a time." /></p>
        </div>
        <div className="landing-product-visual" aria-label="Illustration of an interview practice session">
          <div className="landing-visual-top"><span className="landing-live-dot" /><CoachingCopy text="YOUR PRACTICE SESSION" /><span className="landing-visual-time">01 / 06</span></div>
          <div className="landing-visual-question"><span className="landing-visual-label"><CoachingCopy text="INTERVIEW QUESTION" /></span><p><CoachingCopy text="Tell me about a challenging clinical experience and what you learned." /></p></div>
          <div className="landing-visual-recording"><span className="landing-wave" aria-hidden="true"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></span><span><CoachingCopy text="Your answer, in your own words" /></span><b>● REC</b></div>
          <div className="landing-visual-insights">
            <div><span><CoachingCopy text="SPEAKING PACE" /></span><strong>Measured</strong><small><CoachingCopy text="Transcript-based estimate" /></small></div>
            <div><span><CoachingCopy text="ANSWER COACHING" /></span><strong><CoachingCopy text="Specific feedback" /></strong><small><CoachingCopy text="Strengths · next steps" /></small></div>
          </div>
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
          <p><CoachingCopy text="Build the skill behind a strong interview answer—not just a script to memorize." /></p>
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

      <section className="landing-value" aria-labelledby="value-heading">
        <div>
          <p className="eyebrow"><CoachingCopy text="FLEXIBLE BY DESIGN" /></p>
          <h2 id="value-heading"><CoachingCopy text="Start with the practice you need—not a $1,500 package." /></h2>
          <p><CoachingCopy text="Choose a short or longer session using question credits. Practice independently, revisit your feedback, and build consistency without scheduling a live mock interview every time." /></p>
        </div>
        <div className="landing-value-mark"><strong>1–6</strong><span><CoachingCopy text="questions per session" /></span><small><CoachingCopy text="You choose the length" /></small></div>
      </section>

      <section className="landing-final-cta" aria-labelledby="final-cta-heading">
        <p className="eyebrow"><CoachingCopy text="YOUR NEXT ANSWER STARTS HERE" /></p>
        <h2 id="final-cta-heading"><CoachingCopy text="Make your experience easier to hear—and remember." /></h2>
        <p><CoachingCopy text="Practice residency interviews with clear feedback, in the language that helps you learn." /></p>
        <Link href="/signup" className="button-link landing-primary-cta"><CoachingCopy text="Start practicing" /> <span aria-hidden="true">→</span></Link>
        <small><CoachingCopy text="Coaching support, not a Match guarantee." /></small>
      </section>
    </div>
  );
}

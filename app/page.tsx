import Link from "next/link";
import LockedFeatureCard from "@/components/LockedFeatureCard";
import { WORKSPACES } from "@/lib/site";
import {
  PILOT_FULL_SESSION_QUESTION_COUNT,
  UPGRADE_BLOCK_TEXT,
} from "@/lib/pilot";

export default function HomePage() {
  return (
    <>
      <section aria-labelledby="hero-heading">
        <p className="eyebrow">Residency interview coaching</p>
        <h1 id="hero-heading">Refine your answers. Keep your story yours.</h1>
        <p className="lede">
          MatchAtelier helps residency applicants practice interview
          questions and get specific, evidence-linked feedback — explanations
          in English or 繁體中文, suggested sentences in English.
        </p>
      </section>

      <section className="pilot-banner" aria-labelledby="pilot-heading">
        <h2 id="pilot-heading">Pilot: one full session, entire features</h2>
        <p>
          Test users get{" "}
          <strong>
            one full interview session ({PILOT_FULL_SESSION_QUESTION_COUNT}{" "}
            questions)
          </strong>{" "}
          with the
          entire feature set visible, including per-answer feedback and a
          comprehensive summary — so you can judge the whole product, not a
          teaser. {UPGRADE_BLOCK_TEXT}
        </p>
        <p>
          <Link href="/signup" className="button-link">Create free account</Link>
        </p>
      </section>

      <section aria-labelledby="workspaces-heading">
        <h2 id="workspaces-heading">Three workspaces</h2>
        <div className="grid">
          {WORKSPACES.map((w) => (
            <article key={w.href} className="card">
              <h3><Link href={w.href}>{w.label}</Link></h3>
              <p>{w.tagline}</p>
              <p className="status-note">{w.status}</p>
            </article>
          ))}
        </div>
      </section>

      <LockedFeatureCard />
    </>
  );
}

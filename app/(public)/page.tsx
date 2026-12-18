import { CoachingCopy } from "@/components/CoachingCopy";
import Link from "next/link";
import LockedFeatureCard from "@/components/LockedFeatureCard";
import { WORKSPACES } from "@/lib/site";

export default function HomePage() {
  return (
    <>
      <section className="landing-hero" aria-labelledby="hero-heading">
        <p className="eyebrow landing-eyebrow"><CoachingCopy text="Residency interview coaching" /></p>
        <h1 id="hero-heading"><CoachingCopy text="Refine your answers. Keep your story yours." /></h1>
        <p className="lede"><CoachingCopy text="MatchAtelier helps residency applicants practice interview questions and get specific, evidence-linked feedback on every answer." /></p>
      </section>

      <section className="landing-workspaces" aria-labelledby="workspaces-heading">
        <h2 id="workspaces-heading"><CoachingCopy text="Three workspaces" /></h2>
        <div className="grid">
          {WORKSPACES.map((w) => (
            <article key={w.href} className="card">
              <h3><Link href={w.href}><CoachingCopy text={w.label} /></Link></h3>
              <p><CoachingCopy text={w.tagline} /></p>
            </article>
          ))}
        </div>
      </section>

      <LockedFeatureCard />
    </>
  );
}

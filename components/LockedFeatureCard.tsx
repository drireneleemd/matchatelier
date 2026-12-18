import { CoachingCopy } from "@/components/CoachingCopy";
export default function LockedFeatureCard() {
  return (
    <section className="card locked" aria-labelledby="human-feedback-heading">
      <p className="eyebrow"><CoachingCopy text="Paid feature" /></p>
      <h2 id="human-feedback-heading"><CoachingCopy text="Human feedback" /></h2>
      <p><CoachingCopy text="Review from a real person will be available as a paid add-on." /></p>
      <button type="button" disabled aria-disabled="true"><CoachingCopy text="Coming soon" /></button>
    </section>
  );
}

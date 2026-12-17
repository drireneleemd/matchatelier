export default function LockedFeatureCard() {
  return (
    <section className="card locked" aria-labelledby="human-feedback-heading">
      <p className="eyebrow">Paid feature</p>
      <h2 id="human-feedback-heading">Human feedback</h2>
      <p>
        Review from a real person will be available as a paid add-on. It is
        not included in the pilot.
      </p>
      <button type="button" disabled aria-disabled="true">
        Coming soon
      </button>
    </section>
  );
}

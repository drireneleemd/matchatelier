export default function LockedFeatureCard() {
  return (
    <section className="card locked" aria-labelledby="human-feedback-heading">
      <p className="eyebrow">Paid feature · Locked in MVP</p>
      <h2 id="human-feedback-heading">Human feedback</h2>
      <p>
        Review from a real person is planned as a paid add-on. It is locked
        during the pilot — visible so you know it is coming, not purchasable
        or usable yet.
      </p>
      <button type="button" disabled aria-disabled="true">
        Locked — coming later
      </button>
    </section>
  );
}

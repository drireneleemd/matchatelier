# ADR-0006 — Director decisions and pilot engineering scope
Date: 2026-12-17. Status: approved product decisions, implementation pending verification.

Irene is director/CEO and directs; Sunny is PM and manages, integrates, tests and deploys; ChatGPT is engineer and writes code.

Pilot testers selected for willingness to provide feedback receive one free full eight-question text session, per-question feedback and comprehensive summary, plus one saved Story they can edit. Feedback submission is voluntary: no enforcement, clawback, survey-completion webhook or conditional entitlement.
Full dashboard remains visible. Audio means recording spoken answers for delivery analysis; locked/coming soon and not required for pilot. Human feedback remains paid but unavailable; do not add checkout or invent prices.
Accounts remain whether or not users convert to paid. This does not approve indefinite retention of answer text, Story revisions, logs, or backups; their periods and deletion workflow remain unresolved. Do not add a patient-information warning.
Taiwanese event remains future marketing. Invite-only pilot remains distinct from future event code tooling.

Implementation: one concurrently stored Story, editable repeatedly, revision history. No Story coaching or evidence-link generation in this slice. Pilot eligibility for Story ignores exhausted session allowance; revoked/expired grants block writes. Owner can still read existing content. Existing owner deletion policy remains; no delete UI added.
One-story limit is pilot-only: paid Story limits are not approved and payment grants are not enabled by this change. RPC is the only authenticated insert/update path; server does not use a service role for Story writes.
Settlement-on-delivery was accepted conceptually, but this branch does NOT change the existing submit-time session settlement behavior. Job lifecycle/settlement change is a separately verified task.

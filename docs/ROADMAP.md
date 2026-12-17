# Roadmap (M0–M11, amended 2026-12-17)

Dependency-driven; each milestone ends at an exit gate. Amendments: pilot
(free version) runs early for feedback; event access removed from MVP path
(future marketing); human feedback locked paid feature in MVP.

- **M0 Repository and continuity foundation** — scaffold, pinned deps, CI,
  docs skeleton. Gate G0: fresh clone installs/checks/tests/builds; next task
  findable without chat; no real data/secrets.
- **M1 Accounts and private data** — auth, onboarding/language, migrations,
  owner policies/RLS, dashboard. Gate: cross-user isolation tests pass.
- **M2 First complete text-practice slice** — pilot shape: one full
  interview session per test user (8 questions),
  entire features visible incl. comprehensive/summary feedback, autosave,
  immutable submission, durable job, real AI adapter, upgrade block after
  the one session, usage reservation, retry.
  Gate: fresh account completes a real text interview with grounded feedback;
  provider-failure and duplicate-submission tests pass.
- **M3 Story and coaching quality + early pilot** — Story CRUD/revisions,
  evidence-linked traits, contextual chat, evaluation suite; then run the
  free-version pilot with real users and collect feedback before building
  audio/payments. Gate: reviewer approves coaching benchmark; pilot feedback
  reviewed, go/no-go on paid build.
- **M4 Minimum administration** — ops dashboard, question/rubric publishing,
  analytics. (Event access/invitations deferred: future marketing.)
- **M5 Audio and preflight** — recording, private uploads, transcription
  review, local preflight. Gate: browser matrix, upload recovery, media
  deletion, job recovery pass.
- **M6 Paid access** — approved pass SKU (unlocks further sessions beyond
  the one free full pilot session; human feedback stays locked until
  separately approved), hosted checkout, verified webhooks, refunds. Gate: billing
  failure/duplicate/refund tests pass; small approved live-payment test.
- **M7 Hardening** — privacy/export/deletion, backups/restore drill,
  accessibility, load/cost test, runbook, rollback rehearsal.
- **M8 Controlled launch and iteration** — widen access, monitor cost/quality,
  decide expand / revise pricing / repeat from evidence.
- **M9 ERAS CV review** — after core loop is stable.
- **M10 Manual Practice Partners** — opt-in introductions, moderation.
- **M11 Automated matching and measured scaling** — only after M10 evidence.

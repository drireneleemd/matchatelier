Duration-reservation follow-up: PR #6 DRAFT, migration 000020 unapplied. Read A2_DURATION_RESERVATIONS.md for current reservation arithmetic, usage settlement, exact-head CI status and Vercel binary prerequisites. OpenAI transcription adapter gpt-transcribe matches approved $0.0045/min; whisper-1 references below are historical. FFMPEG_PATH is not read at runtime; AUDIO_FFMPEG_PATH is test-fixture-only. No live merge/deploy/activation performed.

# A2 engineering completion / live-validation handoff

This checkpoint supersedes earlier "remaining engineering open" notes in BUILD_STATE.md, HANDOFF.md and TASKS.yaml. A2 remains in_progress until live acceptance, not because the listed implementation gates are unfinished.

## Verified implementation
Runtime analysis worker, durable per-stage checkpoints, confirmed-only immutable inputs, atomic report/feedback/delivery settlement, revision-bound report and recorded-delivery metrics are implemented.
Budget bounds: explicit reviewed model/rates, bounded UTF-8 request, bounded completion tokens, per-provider duration envelopes, independent fallback holds and atomic $1/session / $50/UTC-month hard caps. Unknown dispatched costs are retained.
Recovery: service-only audited retry/release RPC + explicit-confirmation CLI, idempotent receipt, preserved attempt history and costs, two manual retry limit, terminal allowance release including exhausted transcription, audit rollback.
Queue alarms: authenticated aggregate health, stale/failed/spend thresholds, scheduler checks HTTP-200 failure payloads, separate worker credentials, all endpoints attempted, no applicant payload logs.
Synthetic evaluation: English and Traditional Chinese provider structured contracts, outcome-claim/schema rejection, oversized-input no-fetch; PostgreSQL confirmed-input worker through checkpoint/publication/rendered report, exactly-once settlement and metrics.
Runbook: docs/A2_WORKER_RUNBOOK.md covers deployment, billing approval, scheduler/alarm wiring, operator recovery and rollback.

## CI evidence
Runtime/code head 1e8e259b6d44219184a192d7c04fe1d79d5b1bc6:
- Push CI 50206084029: SUCCESS
- PR CI 50206090743: SUCCESS
Both include verify (lint/typecheck/unit/integration/AI/build/checkpoint), browser, sql-concurrency, and analysis-sql (actual ordered migration chain + operations races + bilingual synthetic delivery).
This documentation checkpoint requires its own final-head CI; record that result in PR #4 before handoff.

## Remaining live validation and deployment approval only
PM reports 000001-000008 + seed, Auth and Vercel credentials ready. Engineering did not independently apply/verify live configuration.
Apply 000009-000019 to staging in order; verify actual Supabase platform/RLS and two-user isolation before approved production migration/rollout.
Privately review current provider prices/token framing/billing semantics and approve envelope; new rate variables are required even when API keys are already present.
Real Groq transcription, controlled OpenAI fallback, timeout/recovery and budget denial; English/Traditional Chinese human-reviewed feedback and full report reload.
Six-answer / time-cap real-media smoke; no synthetic test is proof of transcription or model quality.
Configure GitHub production secrets CRON_SECRET and JOBS_WORKER_SECRET; Actions failure notifications and independent dead-man workflow-freshness monitoring. Test actual alarm receipt and observe scheduler tick.
PM acceptance controls merge/deploy/activation. PR #4 remains draft/unmerged. Both workers, monitor, scheduler and A0 remain disabled. No live provider call, migration or deployment performed here.

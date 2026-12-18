# A2 scheduler and recovery runbook
Status: engineering checkpoint, NOT release-ready. PR #4 remains draft; A0 closed.

## Runner and activation
GitHub Actions workflow .github/workflows/a2-workers.yml is the selected worker runner.
It schedules every five minutes on main, with workflow_dispatch for an operator tick.
It is disabled unless repository variable A2_WORKER_SCHEDULER_ENABLED equals true.
GitHub scheduled runs can be delayed; five minutes is not a processing SLA.
The existing Vercel daily audio-retention cron remains separate and unchanged.

Before activation: merge approval, exact-head CI green, isolated staging migration validation, provider budget-bound validation and observed live staging tests.
Configure GitHub production environment variable A2_WORKER_ORIGIN to the canonical HTTPS origin and secret CRON_SECRET matching deployment.
Set deployment A2_TRANSCRIPTION_WORKER_ENABLED=true and A2_ANALYSIS_WORKER_ENABLED=true only after acceptance.
Configure both approved call ceilings and required real-provider/service credentials.
Do not enable scheduler while either worker is disabled: non-2xx responses fail the workflow.
Manual dispatch also requires main and the activation variable; it is not a bypass.

## Execution contract
scripts/a2-scheduler.mjs awaits both authenticated POST endpoints, refuses HTTP redirects and bounds each request to 130 seconds.
At most four rounds per scheduled run; no fire-and-forget request. One analysis provider call per invocation.
The workflow has a 12-minute cap and non-cancelling concurrency group to avoid intentionally interrupting dispatched work.
Only kind/result metadata is logged; provider payloads, transcripts, audio and secrets are excluded.
HTTP failures or unhealthy worker results fail the workflow. Configure and verify responsible operator notifications before launch.
A healthy tick is not backlog monitoring; queue-age and dead-job alarm implementation remains an engineering gate.

## Costs
Every analysis call reserves and dispatches a lease-fenced atomic hold before contacting a provider.
Dispatched ceilings are retained on errors, timeouts and uncertain outcomes; legacy estimates are not billing receipts.
An arbitrary positive ceiling does not establish a safe spend bound. Verify configured provider/model pricing, worst-case prompt/output bounds and summary growth before activation.
Budget-bound proof/enforcement remains unfinished engineering work, not merely live validation.

## Recovery
Disable scheduler and both workers on unexpected spending, repeated provider failure or inconsistent delivered state.
Inspect job IDs/status, available_at, lease expiry, failure count and hold state only.
Kind-specific claims recover expired leases; validated checkpoints survive and successful attempt audit rows remain.
Successful checkpoints do not consume the bounded failure budget. Failed calls and expired leases do.
Provider response loss before checkpoint acknowledgement may require another billable call; retain the earlier dispatched hold.
Never delete attempt audits, manually mark success, insert settlement rows or release unknown dispatched holds.
An exhausted job remains failed with allowance reserved. Audited operator retry/release tooling is still unfinished.
Publication/report/feedback/settlement/session completion are one transaction; inspect delivered state before acting after response loss.

## Verified evidence and outstanding gates
Commit 79650ef passed CI run 50202091959: verify, browser, sql-concurrency and actual migration-chain analysis-sql.
This predates scheduler/legacy runtime hard-disable changes; do not treat it as final-head evidence.
English and Traditional Chinese synthetic worker/resume and report-mapping unit tests exist; they are NOT full DB-backed end-to-end evaluation.
Remaining engineering: DB-backed bilingual full/time-cap worker-to-render evaluation, budget-bound enforcement, audited exhausted-job recovery, backlog alarms, final exact-head CI and regression review.
Then live validation: actual Groq/fallback and analysis, Supabase auth/RLS integration, deployment browser flow, observed scheduler/notifications, cost reconciliation.
No production migration, provider call, scheduler activation, merge or release performed here.

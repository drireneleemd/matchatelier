# A2 worker operations — implementation checkpoint, NOT activation-ready

PR #4 stays draft. A0 stays closed. Neither endpoint is activated by this document.
Remaining engineering gates: replace legacy submit/inline settlement; compatible report reader and metrics; actual end-to-end bilingual evaluation; scheduler implementation and recovery drills.

## Current worker contracts
POST /api/jobs/transcription and POST /api/jobs/analysis require Authorization: Bearer CRON_SECRET.
Analysis additionally requires A2_ANALYSIS_WORKER_ENABLED=true, real AI provider, service credentials and A2_ANALYSIS_CALL_CEILING_MICROUSD.
A call ceiling must cover the configured model, worst allowed prompt and output, including summary input. An arbitrary positive ceiling is NOT evidence of a safe cost bound. Verify provider pricing and input limits before enabling.
Analysis does one provider call per invocation, checkpoints each validated answer then summary, and atomically publishes/settles through a2_publish_analysis.
Each invocation reserves/dispatches its own hold. Provider errors, timeouts and response loss retain dispatched ceilings; never release unknown outcomes using legacy estimated prices.
Successful checkpoints retain monotonic attempt audit rows; failures and expired leases consume a separate bounded failure budget.

## Scheduler requirements (still to implement)
No fire-and-forget invocation from a browser request. Deployment-owned scheduler must invoke authenticated POST, observe response and retry infrastructure failures.
Existing daily retention cron is NOT a suitable analysis scheduler and is unchanged.
Do not configure Vercel GET cron against POST-only routes. Required schedule/runner selection and executable auth/recovery tests remain engineering work, not merely live validation.

## Recovery and reconciliation
Disable both workers first on unexpected spend, repeated provider failures or inconsistent report state.
Inspect only job IDs/status/lease expiry/failure counts/hold state; never log transcripts, audio, credentials or provider bodies.
Queued jobs are claimed only after available_at; expired running leases are recovered by their kind-specific claim RPC.
Validated checkpoints survive recovery. A failure after dispatch can incur a duplicate billed call if checkpoint persistence was not acknowledged.
Never manually mark a job succeeded, insert a settlement, delete attempt audit rows, or release dispatched cost holds to force progress.
An exhausted job remains failed and its allowance remains reserved pending an authorized audited recovery/release implementation. No user retry endpoint may reset bounded failures automatically.
Publication response loss is safe: inspect delivered report and settled reservation before any action. Publication and allowance settlement must remain one transaction.

## Deployment evidence still required
Apply complete migration chain on isolated staging; exact-head CI green; owner isolation, budget/concurrency and crash/recovery drills.
Then verify real transcription/fallback, confirmed-input analysis, full and time-capped reports, English and Traditional Chinese explanations, observed scheduler invocation and privacy-safe alert delivery.
No production migration, provider call, merge or release is authorized here.

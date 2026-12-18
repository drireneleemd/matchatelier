# A1 retention scheduler: Vercel Cron only

Decision: retain the ONE Vercel Cron in vercel.json, daily 04:00 UTC. Do not also enable pg_cron, GitHub scheduled cleanup or another external scheduler. Endpoint has bearer authentication, a separate AUDIO_RETENTION_ENABLED switch, no caching and a 60-second declared execution budget. Project/plan support and production cron registration must be verified live; declaration is not activation.

## Activation order (PM deployment owner)
1. Keep A0 recording release gate CLOSED. Merge only after review/CI; apply migration 000008 once after 000001-000007 + seed, respecting PM ownership. Changed 000008 must not be replayed on an already migrated project.
2. Configure server-only Supabase URL/service key and high-entropy CRON_SECRET securely in Vercel. Never paste secrets into repo/chat. Set AUDIO_RETENTION_ENABLED=false first. Deploy; confirm wrong/missing bearer returns 401, valid bearer returns 503 without database work.
3. On isolated Supabase staging, verify full migrations, actual Storage uploads, private policies/two-user playback denial, cleanup-finalize and token-boundary behavior. Seed synthetic expired, fresh and orphan objects; confirm only eligible bytes are removed through Storage API and exactly one metadata deletion audit is committed.
4. After DB/env/route wiring passes, set AUDIO_RETENTION_ENABLED=true and redeploy. Manually invoke with bearer securely. Require healthy=true, failed=0, backlog=0. A 503 is an actionable failure, NOT success. Repeat invocation to verify idempotency; review cron registration and execution logs in Vercel.
5. Verify the first scheduled daily invocation actually executes and succeeds. Record deployment ID, database version, manual and scheduled timestamps/results in acceptance evidence. This live activation has NOT been performed by engineering.

## Operation and alarms
Playback expires independently at 7 days. Daily execution targets deletion on the next successful sweep (up to ~24h nominal scheduling lag); it is not an exact deletion-time guarantee. Vercel scheduling/delivery and runtime limits are operational dependencies. PM checks daily execution logs and configures available failed-invocation and missed-run alerting in hosting/monitoring before release; no external alert delivery is claimed here. A missing daily success, 503, nonzero backlog, repeated retry audit or overdue object requires same-day investigation and authenticated manual reruns until drained. Page the deployment owner if retention exceeds the approved lag.

Each invocation handles at most 100 tracked rows and 100 orphans. Nonzero remaining inventory yields 503 so backlog cannot silently look green. Under load, run additional authenticated sweeps; evaluate scheduler cadence/worker capacity before expanding pilot. Concurrent sweeps can repeat idempotent Storage removal but terminal database claims prevent finalize or token issuance from reviving deleted takes. A successful removal followed by receipt failure remains deleting for safe retry. Untracked objects are inventoried only after 7 days; never reuse immutable paths.

Signing reserves a 130-minute safety window before the 2-hour Storage token is minted, with service requests bounded to 30s. Near-expiry issuance is denied. Validate provider token lifetime and runtime timing live before activation. Service request errors/timeouts fail closed and surface failure rather than returning success.

## Rollback
Disable AUDIO_RETENTION_ENABLED and redeploy to stop removals, keep A0 closed, preserve metadata/tombstones and investigate. Do not restore direct Storage access, reselect deleting attempts, clear token guards or delete metadata by SQL. Re-enable only after wiring and synthetic retention checks pass. A0 must remain closed until A1/A2 release approval.

## Current evidence
18936a8 / CI 50191426877 browser + base verification green.
ce35166 / CI 50191904175 verification + browser + executable PostgreSQL16 concurrency green.
This scheduler checkpoint CI pending. Remaining is live Supabase, actual browser/media deployment validation, and deployment-owned scheduler activation/observed scheduled run + alert wiring. No production changes made.

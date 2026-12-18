Duration-reservation follow-up: PR #6 DRAFT, migration 000020 unapplied. Read A2_DURATION_RESERVATIONS.md for current reservation arithmetic, usage settlement, exact-head CI status and Vercel binary prerequisites. OpenAI transcription adapter gpt-transcribe matches approved $0.0045/min; whisper-1 references below are historical. FFMPEG_PATH is not read at runtime; AUDIO_FFMPEG_PATH is test-fixture-only. No live merge/deploy/activation performed.

# A2 worker operations and live acceptance

## Scope and state
PM reports live migrations 000001-000008, seed, Auth and Vercel credentials configured. Engineering has not applied 000009-000019, activated workers, merged PR #4, or called a live provider. A0 remains closed. All flags below default off. Apply migrations in order on staging first, then approved production before app rollout.

## Budget envelope (fail closed)
The database serializes authorization and reserves full dispatched ceilings against $1/session and $50/app/UTC-month. Unknown outcomes, timeout, fallback and manual retry NEVER refund provider spend. A successful report alone settles the user's allowance, exactly once.

Set AI_PROVIDER=openai and AI_MODEL to the exact reviewed model. Set A2_BILLING_REVIEWED_MODEL to the identical name. Before setting A2_BILLING_ENVELOPE_APPROVED=true, record current authoritative provider tariff, model tokenizer/billing semantics, rounding/minimums, date and reviewer in the private deployment record. Environment rates are upper bounds, not the informational pricing.ts estimates:
- A2_INPUT_MICROUSD_PER_MILLION and A2_OUTPUT_MICROUSD_PER_MILLION: positive integer upper bounds for all billable input/output tokens, including reasoning if applicable.
- Analysis request JSON has a 64000 UTF-8-byte cap, plus 4096 input-token framing allowance; output is bounded by max_completion_tokens (worker caps at 1400). Confirm reviewed model's byte/token/framing assumptions. Unsupported billing semantics remain disabled.
- A2_ANALYSIS_CALL_CEILING_MICROUSD must cover ceil(((64000+4096)*inputRate + configuredOutputTokens*outputRate)/1000000). No unknown-model fallback. Oversize prompts are rejected before fetch.
- A2_GROQ_MICROUSD_PER_BILLED_SECOND and A2_OPENAI_MICROUSD_PER_BILLED_SECOND must each round UP to an integer bound, including minimum/rounding. TRANSCRIPTION_CALL_CEILING_MICROUSD covers 1500 times the larger rate, per request; media is bounded to 1442 seconds. Primary and fallback receive independent holds.
- Verify Groq whisper-large-v3 and fallback OpenAI whisper-1 identities/billing. If actual tariff cannot fit this envelope, do not approve it.

For N<=6 answers, successful no-retry analysis needs N+1 calls. Full primary+fallback transcription needs 2N holds. Nominal held envelope = 2N*T+(N+1)*A. Automatic transcription retries can consume up to 6N*T (3 attempts, 2 providers); manual recovery can raise this to 18N*T. Analysis checkpoints do not rerun already persisted stages, but failures can consume additional A holds. Every call still independently passes the immutable $1/$50 hard caps; a worst-case retry path may stop before delivery. Do NOT promise all retries fit $1. Review remaining balance before recovery. Conservative holds can exhaust the app cap before actual invoices do.

## Scheduler and alarms
Deployment: A2_TRANSCRIPTION_WORKER_ENABLED=true, A2_ANALYSIS_WORKER_ENABLED=true and A2_QUEUE_MONITOR_ENABLED=true only after staging acceptance.
GitHub production environment: A2_WORKER_ORIGIN HTTPS origin, CRON_SECRET and JOBS_WORKER_SECRET matching deployment. Repository variable A2_WORKER_SCHEDULER_ENABLED=true only after merge to main.
Workflow .github/workflows/a2-workers.yml runs every five minutes on main, serializes overlapping runs, awaits one transcription POST, one analysis POST and authenticated aggregate health GET. Separate secrets are used. An HTTP 200 carrying failed/stale/disabled is an alarm, not success. All three endpoints are attempted even after a failure. No response bodies or applicant content enter logs.
Health 503: queued >15 min overdue, running lease >5 min expired, any failed job, or >=$45 held current month. $45 is warning; $50 remains hard stop. Expected throughput is deliberately low: one item/stage per tick; monitor pilot load.
PM must enable Actions failure notifications to the responsible operator and test receipt. GitHub scheduling has no punctuality guarantee and cannot detect its own missing runs. Configure an independent uptime/dead-man monitor for authenticated /api/jobs/health and scheduler workflow freshness (alert if no completion in 15 minutes). Configure this privately, do not expose cron secrets in URLs. Alarm delivery and scheduler freshness are live gates, not proven by CI.

## Exhausted-job recovery
Disable scheduler and both worker flags; wait for in-flight invocations/leases to finish before manual recovery. Inspect private job, attempts, selected unexpired audio, input snapshots, checkpoints, reserved allowance and remaining held budgets. Never edit attempt history or clear cost holds.
Use scripts/a2-recover.mjs with SUPABASE_URL (HTTPS origin), SUPABASE_SERVICE_ROLE_KEY and:
A2_RECOVERY_JOB (UUID), A2_RECOVERY_REQUEST (fresh UUID), A2_RECOVERY_OPERATOR (operator UUID), A2_RECOVERY_ACTION (retry or release), A2_RECOVERY_REASON (3-80 lowercase alphanumeric/underscore reason code), A2_RECOVERY_CONFIRM (exact job UUID).
Run node scripts/a2-recover.mjs from a trusted private shell; never paste secrets in chat or commit them.
Retry requires failed state, reserved allowance and valid selected audio / immutable analysis inputs. It preserves monotonic attempt audit and checkpoints, resets only analysis failure counter, allows at most two manual retry receipts per job, and never resets spending. Repeat the SAME request UUID after response loss; altered action/reason/operator conflicts.
Release accepts a failed A2 transcription or analysis job with no delivered report. It atomically cancels session jobs, releases reserved allowance once and appends audit; audit failure rolls the operation back. It is terminal, not a provider-cost refund. It also supports permanent abandonment before analysis after transcription exhaustion, without direct SQL mutations.
Re-enable only after privately verifying receipt, job state, unchanged dispatched holds and allowance ledger.

## Synthetic evidence versus live acceptance
CI applies actual migrations 000001-000019 to PostgreSQL platform stubs, runs concurrency/rollback/RLS tests, recovery races, queue alarms, and en/zh-Hant worker-to-publication-to-rendered-report synthetic fixtures. These verify wiring, confirmed-only inputs, metrics, checkpoint resume and exactly-once settlement; they do not prove live transcription quality, feedback quality or Supabase platform behavior.
Live gates: apply staged migration chain; real Supabase two-user/RLS and media smoke; real Groq/OpenAI fallback; reviewed billing rates/token framing; English and Traditional Chinese human-reviewed feedback including unsupported-claim refusal; six-answer and time-cap report delivery/reload; cost rejection and timeout recovery; alarm delivery/dead-man freshness; observed scheduler tick. Keep A0 closed until PM signs acceptance.
Rollback: disable scheduler first, both worker flags next, and A0 gate closed. Preserve schema, reports, checkpoints, audit and dispatched holds. Do not down-migrate or refund unknown cost.

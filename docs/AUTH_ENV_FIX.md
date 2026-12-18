# Auth production hydration fix - 2026-12-18

Root cause: getPublicSupabaseConfig defaulted to an alias of process.env; Next.js cannot inline public variables through that alias. SSR could see the pair while the hydrated browser could not. Default config now constructs only the two public properties using literal process.env.NEXT_PUBLIC_* references. Explicit env injection, trimming and fail-closed missing-pair behavior remain intact. No service role exposure or next.config env export added.

CI: default/injected config unit tests plus actual next build/start and Chromium for configured, missing URL, missing key and missing both. Covers login/signup/password-reset rendering and interactive client validation without live auth calls. Exact-head CI must be inspected. No live fix claimed until PM deploys a new build; changing runtime variables alone cannot patch an already-built browser bundle.

## Director supplies approval, not guessed rates
Record dated authoritative tariff sources, reviewer, exact analysis model, token/framing/reasoning billing assumptions and transcription minimum/rounding semantics in a private deployment record. Approve:
- AI_PROVIDER=openai; AI_MODEL and A2_BILLING_REVIEWED_MODEL identical.
- AI_MAX_OUTPUT_TOKENS (current default 1400).
- A2_INPUT_MICROUSD_PER_MILLION and A2_OUTPUT_MICROUSD_PER_MILLION: positive integer tariff upper bounds.
- A2_GROQ_MICROUSD_PER_BILLED_SECOND and A2_OPENAI_MICROUSD_PER_BILLED_SECOND: positive integer upper bounds including rounding/minimums; verify whisper-large-v3 and whisper-1.
- A2_ANALYSIS_CALL_CEILING_MICROUSD and TRANSCRIPTION_CALL_CEILING_MICROUSD: approved ceilings meeting lib/ai/bounds.ts and the existing worker runbook.
- Only after review, A2_BILLING_ENVELOPE_APPROVED=true. Leave unapproved/unset now. $1/session and $50/app/month remain unchanged; retries need not all fit.

## PM provisions privately
- Generate two independent cryptographically random secrets: JOBS_WORKER_SECRET for transcription, CRON_SECRET for analysis/health and retention. Install server-only in intended Vercel environments; production values must match GitHub environment production secrets of the same names. Preview should use separate values and must not be driven by the production scheduler. Never paste values into chat/Git.
- GitHub production environment variable A2_WORKER_ORIGIN: approved deployed HTTPS origin, no credentials/path/query/hash.
- Configure Actions failure recipients, independent authenticated health and workflow-freshness monitor, responsible operator and tested alert receipt.
- After staged acceptance, separately authorize worker/monitor flags and repository variable A2_WORKER_SCHEDULER_ENABLED; keep off in this patch. A0 remains closed pending PM live acceptance.
- Deploy a fresh build after approval/merge, with public Supabase URL/key present at build time. Verify hydrated login/signup and actual signup/verification/sign-in/reset on approved test accounts. No new migration required.

PM report: main 880aef5 Ready; 000001-000019 applied, 24 tables, Prod+Preview env set. This supersedes earlier migration-pending notes as reported state, not new engineering live evidence.

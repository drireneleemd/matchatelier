Profile SQL follow-up: real failure permission denied for profiles UPDATE. Add migration 000027 explicit authenticated profile select/insert/update, preserving owner-only RLS and context RPC denial; add foreign update/insert regression. Prior PR12/13 CI green; new PR14 head pending. No live changes.

CI real-failure repair: preserve Settings values on action reset; await native devicechange React commit; separate SQL privilege-denial and immutable-trigger assertions. Exact-head CI pending. No live changes.

Director follow-up: implemented optional bilingual USCE type/duration, self-reported ECFMG status and training stage; migration 000026 extends default-off context allowlist. PRs #12-14 rerun; failures still expose null steps and BlobNotFound logs, annotations endpoint unavailable. No green claim; no CI bypass or live changes.

Applicant profile expansion: optional bilingual onboarding/settings, up to three searchable specialties + Other, years/contact/exams and optional background; migration 000025 and opt-in immutable session/analysis context (no email/name). Tests added; CI pending, no passing claim or live changes. Stacked on draft #13. See docs/APPLICANT_PROFILE.md.

Director question bank checkpoint: source XLSX read locally (SHA256 27de3431fe8e50d57c24538de9e0d0ad292a89629eb181b861f3d4687766f7a5), 254 rows -> 253 unique / 14 categories. Draft #13 stacked on #12; migrations 000023/24 not applied live. Bank start/profile specialty/immutable snapshots and reimport tooling implemented; PostgreSQL acceptance added but NOT verified. CI 50363974188 failed all nine jobs with no step details/log URLs. Local importer + generated XLSX roundtrip/formula-rejection test passed. No merge/deploy/activation. See docs/DIRECTOR_QUESTION_BANK.md.

Director UI policy: compact selector with bilingual setup popup; summary >=5 completed; 30 recorded minutes across client/media/SQL and duration holds. Additive migration 000022 required, not applied live. Six credits/session and $1/session/$50/month cost caps unchanged. New-head CI pending; no merge/deploy/provider calls/activation. See ADR-0010.

Question credits: 1–6 selector and atomic start/reserve + abandon/release implemented. Additive 000021 preserves historical ledger units; existing pilot+admin100 converts to 606 total credits before historical usage, no duplicate grant. Publication settles delivered answers and releases unreached credits; summary only at 6 completed. Migration NOT applied live; exact-head CI pending. No activation/merge/deploy/provider calls.

Director recording gate checkpoint: server-only exact-account opt-in implemented at practice UI/start/complete, feedback retry and audio begin. Public PILOT_RECORDING_READY remains false. Missing/invalid config fails closed. Existing consent, ownership, allowance, recovery and budget checks retained. No activation performed. Session-length/question-credit implementation is NOT included; director one-question smoke remains blocked on that work. Exact-head CI pending.

Localization audit follow-up: baseline 60f74cd push/PR CI green (50352147970 / 50352156550). Fixed unlocalized feedback empty state, dashboard lede/scope/errors/accessibility, report metrics/accessibility and English original-answer markup; practice notices preserve allowlisted actionable errors. Added regression coverage. This new head requires CI; authenticated browser settings persistence remains open. No session-credit or gate activation claim; no live changes.

PR #8 repair: merged main 258f99b with pinned LGPL ffprobe packaging retained; fixed locale action mocks and validation expectations. Exact-head CI pending; no activation.

PR #7 assertion fix: accept configure default static flags; retain ELF shared-codec rejection and LGPL/provenance checks. Added default/explicit configuration and base-runtime/shared-codec regression cases. Exact-head CI pending; no merge/deploy/activation.

FFPROBE LGPL replacement checkpoint: removed GPL npm dependency; dated SHA-256-pinned LGPL static candidate, executable license/configuration checks and retained trace/media tests. Exact-head CI pending; no merge/deploy/activation. Localization remains next; six-question-credit implementation follows localization.

A2 ffprobe packaging checkpoint (2026-12-18): pinned Linux-x64 static executable, exact binary provenance, /api/audio-only Next tracing, postbuild 240 MB trace safety budget, packaged-binary media tests and PM deployed smoke plan added. Exact-head CI pending; no live smoke/merge/deploy/activation. License/corresponding-source and old-build security review remain PM release gates. See docs/A2_FFPROBE_VERCEL.md.

A2 duration reservations checkpoint (2026-12-18): draft PR #6, base main 98317b5. Provider-specific holds use server-verified duration plus independent fallback authorization. Explicit duration usage can shrink only its lease-fenced hold; unknown usage/outcomes keep the full hold. Analysis reserves the existing computed request envelope (operator $0.50 remains a maximum). Added migration 000020, not applied live. CI validation IN PROGRESS; no green claim. gpt-transcribe is verified current at approved $0.0045/min; runbook whisper-1 reference is stale. Vercel binary packaging/live smoke remains PM-owned and unresolved. No merge/deploy/provider call/activation. See docs/A2_DURATION_RESERVATIONS.md.

Auth public-env fix checkpoint (2026-12-18): based on main 880aef5; direct NEXT_PUBLIC references replace process.env alias for browser inlining. Unit/default-injection and real Next production Chromium configured/missing-pair regression added. Exact-head CI pending. PM reports main deployed Ready and live migrations 000001-000019 applied (24 tables); not independently revalidated here. No merge, production deployment, provider call, secret change or gate activation. Billing review/secrets remain blockers; see docs/AUTH_ENV_FIX.md.

A2 operations checkpoint: audited idempotent recovery, aggregate queue health, separate scheduler credentials and fail-closed reviewed billing envelopes implemented. 3443442 CI push/PR green including bilingual PostgreSQL synthetic delivery; later billing/retry/health additions need exact-head CI. Live 000001-000008 prerequisites PM-verified; 000009-000019 still unapplied here. See A2_WORKER_RUNBOOK.md. PR #4 draft; workers/scheduler/A0 disabled. Final-head validation remains open until inspected.

A2 checkpoint aba57b6: resumable analysis + atomic holds, enqueue-only web submission, revision-bound report/metrics, retired inline factory/legacy Supabase completion, disabled bounded GitHub Actions scheduler and auth/scheduler tests implemented. Prior 79650ef CI 50202091959 GREEN (verify/browser/sql-concurrency/analysis-sql); newer head CI queued when checked. NOT live-only: full DB-backed bilingual e2e, budget-bound enforcement, audited exhausted-job recovery/backlog alarms and final regression validation remain OPEN. See A2_WORKER_RUNBOOK.md. PR #4 draft; A0 closed; no live changes.

A2 integration checkpoint: web submission/retry now authenticated enqueue-only (no legacy complete/inline analysis); report page uses user-scoped persisted publication/immutable revision mapping, raw pace/filler metrics and confirmed revision labels. Fixes initial integration schema/type mismatches and checkpoint inventory. Tests added, exact-head CI pending. NOT live-only: scheduler, full DB-backed bilingual e2e, legacy service hard-disable/recovery and budget-bound validation remain OPEN. PR #4 draft, A0 closed; no live changes.

A2 runtime follow-up: synthetic worker tests added for en/zh-Hant checkpoint/resume and budget-denied no-dispatch; preserve monotonic attempt audit (separate bounded failure counter) instead of deleting successful checkpoints. Operations checkpoint documents activation blockers. NOT live-only: legacy replacement, report/metrics, full synthetic e2e, scheduler/recovery implementation remain OPEN. Exact-head CI pending; PR #4 draft; A0 closed.

A2 runtime checkpoint: added disabled authenticated analysis runner, one external call per invocation, confirmed-input-only prompts, lease-fenced durable validated checkpoints and atomic per-call budget holds. Full dispatched ceilings retained (no unverified billing estimates). NOT live-only: legacy settlement replacement, report reader/metrics integration, bilingual synthetic e2e and scheduler/recovery runbook remain open. CI pending on this checkpoint; PR #4 draft, gate closed; no live calls/migrations/deploy.

A2 publication foundation: migration 000016 atomically publishes complete report + feedback + immutable input revisions + settlement + job/session completion, lease-fenced/idempotent. Actual 000001-000016 migration-chain CI + 12-way enqueue/publication + rollback/RLS tests added. Fixes schema inventory regression on e56bf4c (verify failed, browser/legacy SQL green). Exact new-head CI pending. Runtime worker/UI/legacy replacement/eval/runbook STILL OPEN; not live-only. No live changes; PR #4 draft, gate closed.

A2 analysis-input checkpoint: migration 000015 adds owner-authenticated confirmed-only immutable input snapshots and isolated lease recovery. GROQ_API_KEY Production+Preview verified by PM. NOT live-only: worker/publication/settlement replacement/report/eval/runbook remain OPEN. CI pending; draft PR #4, gate closed, no live changes.

A2 director transcription decision: ADR-0008 selects Groq whisper-large-v3 by default with one automatic OpenAI fallback per lease after provider failure/rate limit. Independent atomic fallback hold and migration 000014 added; both dispatched holds retained. Director adds GROQ_API_KEY in Vercel. CI pending for this checkpoint; no live calls/migrations, PR #4 draft/unmerged, worker disabled, A0 closed. Broader A2 analysis/report/settlement work remains OPEN.

A2 transcription-worker checkpoint: disabled-by-default authenticated POST runner, isolated transcription claim (000013), SHA-256 validation, selected-take atomic cost reservation/dispatch, lease-fenced publication and conservative unknown-cost retries. Added worker/route unit tests, executable SQL dispatch races and actual transcript DOM tests. Operator-approved per-call ceiling is REQUIRED; no guessed provider pricing. Analysis worker, atomic delivery settlement, report flow/evaluation and final runbook remain OPEN; NOT live-only. PR #4 remains draft/unmerged; A0 stays closed. No live migration/provider call. Previous 05eb531 CI status is recorded separately; this new head requires CI.

A2 transcript UI/enqueue checkpoint: authenticated selected-take request RPC 000012, owner-filtered review state, correction/confirmation UI and deterministic metric labels mounted. Added executable enqueue authorization/race tests and render test. 3f0ab89 SQL/verify passed; browser final completion pending when prepared. This head CI pending. Worker/provider cost wiring, atomic report settlement, full browser review tests and runbook remain OPEN. PR #4 draft/unmerged, gate closed; no live migration/provider call. Vercel preview bot reports daily deployment quota exhausted (not a GitHub CI failure).

A2 transcript-storage checkpoint: migration 000011 adds immutable raw transcript, fenced worker publication, authenticated selected-take/revision confirmation and PostgreSQL owner/concurrency tests. Base 9d34be4 CI 50194998484 and 50194993016 GREEN. New-head CI pending. UI/worker integration, delivery settlement, runbook remain OPEN; not live-only. PR #4 draft/unmerged; no live changes.

A2 checkpoint 3: migration 000010 adds idempotent queue, SKIP LOCKED claims, lease fencing/recovery, bounded retries/backoff and job-fenced cost dispatch; executable PostgreSQL races added. Checkpoint 1 fb6037c CI runs 50194525649 and 50194566473 GREEN. Checkpoints 2/3 exact-head CI pending. Still NOT wired to session flow/provider workers; confirmation + atomic delivery settlement remain OPEN. PR #4 draft; do not merge; no live changes.

A2 checkpoint 2: service-only atomic AI cost-hold SQL + executable 50-way PostgreSQL cap/dispatch/settlement tests added. Not yet integrated into provider workers. No live changes; A2 incomplete; CI pending. Migration 000009 follows 000008.

A2 checkpoint 1: adapters + deterministic metrics added; CI pending. A1 PR #3 merged 3578581 per PM; live wiring includes 000008. A2 remains incomplete; see docs/A2_ACCEPTANCE.md. Draft only, gate closed, no live changes.

A1 scheduler checkpoint: ce35166 CI 50191904175 GREEN across verification/browser/PostgreSQL concurrency. Scheduler selected: Vercel Cron only (existing daily 06:00 UTC config), explicit activation switch after DB/env wiring, auth tests, bounded service requests, backlog failure signal and runbook in docs/A1_RETENTION_RUNBOOK.md. Finalized upload receipt fixes response-loss recovery without re-signing. This head CI pending. Remaining: live Supabase/browser/media deployment validation and deployment-owned scheduler activation/observed run + alarm wiring. PR #3 remains draft; A0 closed; no live activation/deploy/migration.

CI correction: a307432 run 50190444878 passed all existing checks but browser installation failed because ubuntu-latest is now 26.04, unsupported by pinned Playwright 1.58.2. Pin runner ubuntu-24.04; no assertions removed. Native browser checkpoint remains pending; same remaining race/SQL/scheduler/live items.

A1 native-browser/DOM test checkpoint: previous 545ede0 CI 50190133091 green. Native Chromium IndexedDB reload, cross-tab Web Lock, cap/retry and actual recorder DOM synthetic-media recovery now execute in CI; this head pending. Ended sessions retain recovery access even if finalization succeeded but local cleanup/response failed. Remaining: orphan/token + cleanup/finalization races; executable SQL concurrency; scheduler configuration/runbook; live Supabase/browser/deployment media validation. A0 closed, PR #3 draft.

## A1 recorder integration checkpoint
Recorder now uses CaptureRecovery with serialized IndexedDB snapshots, Web Lock before begin/recovery, explicit original-answer recovery, retained bytes until finalize, cap-preserving partial countdown. Five executable injected-storage behavioral cases added; these are not native-browser IndexedDB/React DOM evidence. Previous head 7849423 CI 50189421894 green. This head CI pending. Remaining: native IndexedDB/recorder UI tests; orphan/token and cleanup/finalization races; executable SQL concurrency; scheduler configuration/activation runbook; live Supabase/browser/deployment media validation. PR #3 draft; A0 closed; no live changes.

## A1 recovery foundation checkpoint
Added transactional IndexedDB capture storage and browser-owned origin-wide Web Lock primitives. Unsupported browsers fail closed. This checkpoint is foundation only: recorder integration, tests, partial-cap recovery, SQL races/orphans and scheduler remain OPEN. CI pending. PR #3 remains draft; no live changes.

## A1 deletion-audit checkpoint (partial; supersedes migration uncertainty)
PM confirms NO migrations applied; 000001-000007 + seed tonight, 000008 only after A1 merge. Added service-only audio_mark_deleted RPC: session-before-attempt lock order, expiry guard, idempotent receipt, metadata + audit atomic transaction, active-slot release. Worker calls RPC only after Storage API removal and now propagates failure-log errors. No SQL Storage deletion. Daily cleanup approval and 24h lag target recorded in ADR; scheduler choice/activation still pending. IndexedDB/recovery, partial-cap preservation, orphan/token races, executable SQL concurrency tests and deployment media validation remain OPEN. No acceptance-complete claim; PR #3 draft, release gate closed, no live changes. Final-head CI pending.

## Current settlement checkpoint (supersedes earlier wall-time/expiry statements)
Verified media duration and SHA-256 now flow through locked SQL settlement; stop no longer charges wall time; finalized expiry anchored to immutable upload creation. Retry uses persisted inspection. CI 50187617266 passed only the earlier packet checkpoint; final-head CI pending. Recovery/cap persistence/orphans/concurrency and release validation are NOT complete. See docs/A1_ACCEPTANCE.md. PR #3 stays draft/unmerged.

## A1 recorded navigation checkpoint (still incomplete)
Mounted RecordedSession instead of text SessionAnswers behind unchanged closed A0 gate. Owner-filtered server state provides saved-answer IDs only; replay uses private proxy. Question navigation locks during recording/upload/unsaved capture. Recorder blocks save/retake while stop acknowledgement is pending. Static wiring regressions added; not browser proof. Consent/preflight implemented in preceding commits. Outstanding: authoritative media-time ledger, IndexedDB recovery and safe stale-attempt UX, mid-answer save at cap, upload-anchored retention/orphans and live DB/browser tests. Current active-attempt guard intentionally fails closed instead of silently stopping another tab. A2 untouched; PR #3 remains draft/unmerged. Final CI pending.

## A1 local mic preflight checkpoint
Added RecordingPreflight to /practice: approved consent before getUserMedia, local test record/replay, explicit heard-voice confirmation and Start disabled until successful test. Test audio is not uploaded; no session/reservation action runs on mic denial. Start action requires consent version and preflight acknowledgement before createPilotSession (client acknowledgement is not cryptographic hardware proof). Public A0 gate remains false. Added STATIC regression tests; real-browser verification and remaining A1 recorder/navigation/media ledger/recovery/retention work are still outstanding. PR #3 draft/unmerged; no live DB/deploy; A2 untouched. Final-head CI pending.

## A1 consent continuation checkpoint
PM supplied approved copy and checkbox label verbatim; stored in ADR-0007 and UI constants with exact-match regression assertions. Missing-consent-copy blocker resolved. Remaining A1 acceptance work is NOT complete; recorder/navigation, pre-reservation preflight, media-time accounting/recovery/cap, upload-anchored retention/orphans and live verification remain outstanding. PR #3 stays draft/unmerged, A0 gate stays closed, A2 untouched. No production migration/deploy/provider call. Final-head CI pending.

## A1 CI correction
Run 50186357794: lint/typecheck passed; 145/146 unit tests passed; schema inventory omitted two newly approved A1 tables. Extend inventory/owner/RLS assertions to recording_sessions and audio_attempts (do not remove checks). Final-head CI pending. A1 remains incomplete; all blockers below still apply.

## A1 engineering checkpoint (INCOMPLETE — do not merge/release)
Branch engineering/a1-recording-20261217; base main 8ac979d. PR #2 merged per PM.
Added private interview-audio schema draft (migration 000008; PM must confirm number), immutable server-issued upload paths, owner/expiry-checked playback proxy, serialized recording ledger RPCs, MediaRecorder component, ffprobe validation boundary, retryable expiry cleanup endpoint + daily cron declaration, and unit tests.
A0 start/complete gate remains false; direct audio begin also gated. No feature enabled on live site. Vercel deployment remains PM-owned.

### Outstanding A1 acceptance blockers (not deferred to A2)
- RESOLVED: exact approved recording consent and label supplied by PM; recorded verbatim in ADR-0007 and UI.
- Mount recorder in question navigation and implement pre-session mic recording/replay preflight BEFORE allowance reservation. Current component is not mounted.
- Persist/recover local capture chunks across reload/interruption and provide explicit stale-attempt recovery UX without stopping another active tab.
- Replace conservative server wall-time accounting with verified cumulative recorded-media accounting and persist measured durations; current ledger includes begin/stop network delay and cannot claim exact recorded time.
- Streaming/chunked transport/browser spike: full 24-minute capture may exceed Vercel request/memory or 25 MiB bucket constraints; ffprobe must be bundled/configured and support actual MediaRecorder WebM without duration metadata.
- End-to-end six-question/time-cap capture completion state, keep final partial answer, unreached labels. A2 handles summary/feedback, not recorder correctness.
- Harden finalize concurrency/idempotency so stale retries cannot select an earlier take after a later take; bind validated media digest/duration to finalization.
- Retention: anchor expiry to actual immutable Storage upload creation, not attempt start; audit+settlement atomicity, orphan scan, stale signed-upload token handling and cleanup/backlog alarms. Daily cron means deletion occurs on next sweep, not exactly at seven days; playback expires independently.
- Actual Supabase migration/RLS/two-user/concurrency tests and real-browser mic-denial/reload/mid-answer-cap/upload smoke.
Local dependency/test/build execution not performed. CI status must be inspected on exact final head; primitive/mock tests are not browser or DB proof. No production migration, provider call, or deploy performed.
A2 remains unstarted (transcription/metrics/durable jobs/budget reservations).

## PR #2 CI correction checkpoint
PR #1 is merged to main (5be6137); PR #2 targets main. Updated tests/unit/stories.test.tsx to assert included pace/filler feedback, recording setup pending, and absence of the obsolete locked-audio label. No runtime, migration or deployment changes. Previous PR CI run 50183655357 failed at this stale assertion; new-head CI pending at commit creation. Local tests not run. PM retains merge/deployment ownership.

> Current authority: ADR-0007-recorded-pilot.md. Recording REQUIRED; up to 6 questions OR 24 recorded minutes, whichever comes first; no per-answer deadline. Raw audio 7 days; keep accounts; $1/session AI ceiling and $50/month app AI ceiling. A0 blocks interview start/completion until A1/A2. Sunny owns PR #1 and migration 000007.

# Engineering handoff — 2026-12-17
Branch: engineering/pilot-auth-story-20261217; base d02890355d40afa6a0af1e3dc84f7d673f795ddf.
Commits: ec68a8f authorization; faf0d44 Story/dashboard; subsequent docs checkpoint.
Roles: Irene directs; Sunny manages/integrates/verifies/deploys; ChatGPT engineers.

## Setup / merge
Do not deploy Story against only migrations 000001–000006. Apply 000007 on isolated staging/local first, then production before app rollout after approval. Existing seed required. No auth-patch migration.
Run npm ci, npm run lint, npm run typecheck, npm run test:unit, npm run test:integration, npm run build, npm run verify:checkpoint. Inspect actual CI results; new tests have not been executed locally here.
No secrets in chat/repo. PILOT_OPEN must remain false for invite-only operation.

## Acceptance criteria and required behavioral verification
1. Anonymous, invalid-auth, unverified-email and non-invited callers cannot issue grants. Forged runtime owner/email arguments are ignored; authenticated identity owns issuance. Repeat issuance does not duplicate grant.
2. Invited pilot can save first Story, reload, edit, reload again; revisions increment only on changed saves, retrying identical edit does not append.
3. Parallel first saves from two tabs create exactly one story. Second story cannot be added through UI OR direct authenticated RPC/table insert.
4. User B cannot read/change User A Story or revisions; forged storyId yields not found. Anonymous cannot execute write RPC. Revoked/expired/no pilot grant cannot write.
5. Exhausting the interview session does not remove the independent one-story save/edit access.
6. Stale changed edit is rejected; no silent overwrite. Reload explicitly before retry. Title/body save atomically.
7. Full dashboard persists, Story count is real (unavailable on load failure), Story link works, audio is required but unavailable until A1/A2, human feedback stays unavailable; no checkout/prices or feedback enforcement.
8. Account still signs in after allowance exhaustion/nonconversion; no patient-information warning added.
9. End-to-end signup→verify→onboarding→up to 6 recorded answers or 24 recorded minutes→per-question feedback+summary plus Story save/edit, including a tester invited after account creation. Verify actual provider and configured budgets on deployment.

## Risks and boundaries
No database/browser tests executed here; static SQL checks are not DB authorization tests. Existing integration live test remains unimplemented; do not claim coverage.
RPC secures Story insert/update; owner delete policy is retained, no delete UI. Paid Story access not enabled. Existing multiple-story data is not deleted; creation is blocked if any exists.
First-create response-loss retry returns one-story-limit error rather than duplicating content; reload shows successful save. Content size is bounded; revision storage grows with edits and retention remains unapproved.
Story read currently loads latest revision per saved Story, including dashboard load; suitable for one-story pilot, optimize before paid scaling.
Existing session settlement remains on submit, not delivery; do not represent this branch as changing it.
No production migration/deploy was performed.

## Next engineering
Fix verification failures first. Then session settlement-on-delivery + durable job claiming/leases/recovery and retries; concurrent budget reservation; synthetic feedback-quality evaluation in both explanation languages; privacy/export/deletion implementation after director retention decisions. Payments/paid allowances remain blocked on approval.

A1 packet-validation checkpoint: see docs/A1_ACCEPTANCE.md. A1 is still in_progress; not acceptance-complete. Live tests deferred, other engineering blockers remain. Final-head CI must be checked; PR #3 stays draft/unmerged.

A2 continuation: PM reports live 000001-000008/seed/Auth/keys verified. Engineering 000009+ remains unapplied here. Fixing exact-head scheduler typing and bilingual settlement lookup; remaining budget/recovery/alarm gates still open. No activation or release.


## Localization branch checkpoint (retained)
# Localization continuation: auth/public/onboarding/practice chrome extended; stale 8-question onboarding copy corrected to 6. Added bilingual public SSR and live browser locale-switch/edit-preservation regressions. Exact-head CI pending; full error inventory/settings persistence acceptance remains OPEN. Session-length/credits not yet implemented. No activation or migration.

# Auth localization continuation: login/signup/reset labels and notices localized; raw auth errors replaced with safe generic copy. Prior 0863b81 push/PR CI succeeded. New-head CI pending. Localization acceptance and session-length/credits remain incomplete.

# Localization continuation: static recording/recovery/preflight/transcript/dashboard/report copy now uses profile locale. Performance prompts/replacement/follow-ups marked English; payloads untouched. CI pending. Still incomplete: complete error/public/practice inventory and bilingual browser acceptance. No session-credit work before localization acceptance.

# Coaching i18n checkpoint 2026-12-18: ADR-0009 accepted. Foundation + profile-scoped SSR/client locale, settings invalidation, sidebar/settings/story labels implemented. INCOMPLETE: dashboard/practice/recording/transcript/report/public/auth/error inventory and bilingual browser tests. Exact-head CI pending; draft only. ffprobe PR #7 40a88de push/PR CI green; license/security/deployed smoke remains PM-owned. No merge/deploy/migration/provider calls/gate activation.

A2 duration reservations checkpoint (2026-12-18): draft PR #6, base main 98317b5. Provider-specific holds use server-verified duration plus independent fallback authorization. Explicit duration usage can shrink only its lease-fenced hold; unknown usage/outcomes keep the full hold. Analysis reserves the existing computed request envelope (operator $0.50 remains a maximum). Added migration 000020, not applied live. CI validation IN PROGRESS; no green claim. gpt-transcribe is verified current at approved $0.0045/min; runbook whisper-1 reference is stale. Vercel binary packaging/live smoke remains PM-owned and unresolved. No merge/deploy/provider call/activation. See docs/A2_DURATION_RESERVATIONS.md.

Auth public-env fix checkpoint (2026-12-18): based on main 880aef5; direct NEXT_PUBLIC references replace process.env alias for browser inlining. Unit/default-injection and real Next production Chromium configured/missing-pair regression added. Exact-head CI pending. PM reports main deployed Ready and live migrations 000001-000019 applied (24 tables); not independently revalidated here. No merge, production deployment, provider call, secret change or gate activation. Billing review/secrets remain blockers; see docs/AUTH_ENV_FIX.md.

A2 operations checkpoint: audited idempotent recovery, aggregate queue health, separate scheduler credentials and fail-closed reviewed billing envelopes implemented. 3443442 CI push/PR green including bilingual PostgreSQL synthetic delivery; later billing/retry/health additions need exact-head CI. Live 000001-000008 prerequisites PM-verified; 000009-000019 still unapplied here. See A2_WORKER_RUNBOOK.md. PR #4 draft; workers/scheduler/A0 disabled. Final-head validation remains open until inspected.

A2 checkpoint aba57b6: resumable analysis + atomic holds, enqueue-only web submission, revision-bound report/metrics, retired inline factory/legacy Supabase completion, disabled bounded GitHub Actions scheduler and auth/scheduler tests implemented. Prior 79650ef CI 50202091959 GREEN (verify/browser/sql-concurrency/analysis-sql); newer head CI queued when checked. NOT live-only: full DB-backed bilingual e2e, budget-bound enforcement, audited exhausted-job recovery/backlog alarms and final regression validation remain OPEN. See A2_WORKER_RUNBOOK.md. PR #4 draft; A0 closed; no live changes.

A2 integration checkpoint: web submission/retry now authenticated enqueue-only (no legacy complete/inline analysis); report page uses user-scoped persisted publication/immutable revision mapping, raw pace/filler metrics and confirmed revision labels. Fixes initial integration schema/type mismatches and checkpoint inventory. Tests added, exact-head CI pending. NOT live-only: scheduler, full DB-backed bilingual e2e, legacy service hard-disable/recovery and budget-bound validation remain OPEN. PR #4 draft, A0 closed; no live changes.

A2 runtime follow-up: synthetic worker tests added for en/zh-Hant checkpoint/resume and budget-denied no-dispatch; preserve monotonic attempt audit (separate bounded failure counter) instead of deleting successful checkpoints. Operations checkpoint documents activation blockers. NOT live-only: legacy replacement, report/metrics, full synthetic e2e, scheduler/recovery implementation remain OPEN. Exact-head CI pending; PR #4 draft; A0 closed.

A2 runtime checkpoint: added disabled authenticated analysis runner, one external call per invocation, confirmed-input-only prompts, lease-fenced durable validated checkpoints and atomic per-call budget holds. Full dispatched ceilings retained (no unverified billing estimates). NOT live-only: legacy settlement replacement, report reader/metrics integration, bilingual synthetic e2e and scheduler/recovery runbook remain open. CI pending on this checkpoint; PR #4 draft, gate closed; no live calls/migrations/deploy.

A2 publication foundation: migration 000016 atomically publishes complete report + feedback + immutable input revisions + settlement + job/session completion, lease-fenced/idempotent. Actual 000001-000016 migration-chain CI + 12-way enqueue/publication + rollback/RLS tests added. Fixes schema inventory regression on e56bf4c (verify failed, browser/legacy SQL green). Exact new-head CI pending. Runtime worker/UI/legacy replacement/eval/runbook STILL OPEN; not live-only. No live changes; PR #4 draft, gate closed.

A2 analysis-input checkpoint: migration 000015 adds owner-authenticated confirmed-only immutable input snapshots and isolated lease recovery. GROQ_API_KEY Production+Preview verified by PM. NOT live-only: worker/publication/settlement replacement/report/eval/runbook remain OPEN. CI pending; draft PR #4, gate closed, no live changes.

A2 director transcription decision: ADR-0008 selects Groq whisper-large-v3 by default with one automatic OpenAI fallback per lease after provider failure/rate limit. Independent atomic fallback hold and migration 000014 added; both dispatched holds retained. Director adds GROQ_API_KEY in Vercel. CI pending for this checkpoint; no live calls/migrations, PR #4 draft/unmerged, worker disabled, A0 closed. Broader A2 analysis/report/settlement work remains OPEN.

A2 transcription-worker checkpoint: disabled-by-default authenticated POST runner, isolated transcription claim (000013), SHA-256 validation, selected-take atomic cost reservation/dispatch, lease-fenced publication and conservative unknown-cost retries. Added worker/route unit tests, executable SQL dispatch races and actual transcript DOM tests. Operator-approved per-call ceiling is REQUIRED; no guessed provider pricing. Analysis worker, atomic delivery settlement, report flow/evaluation and final runbook remain OPEN; NOT live-only. PR #4 remains draft/unmerged; A0 stays closed. No live migration/provider call. Previous 05eb531 CI status is recorded separately; this new head requires CI.

A2 transcript UI/enqueue checkpoint: authenticated selected-take request RPC 000012, owner-filtered review state, correction/confirmation UI and deterministic metric labels mounted. Added executable enqueue authorization/race tests and render test. 3f0ab89 SQL/verify passed; browser final completion pending when prepared. This head CI pending. Worker/provider cost wiring, atomic report settlement, full browser review tests and runbook remain OPEN. PR #4 draft/unmerged, gate closed; no live migration/provider call. Vercel preview bot reports daily deployment quota exhausted (not a GitHub CI failure).

A2 transcript-storage checkpoint: migration 000011 adds immutable raw transcript, fenced worker publication, authenticated selected-take/revision confirmation and PostgreSQL owner/concurrency tests. Base 9d34be4 CI 50194998484 and 50194993016 GREEN. New-head CI pending. UI/worker integration, delivery settlement, runbook remain OPEN; not live-only. PR #4 draft/unmerged; no live changes.

A2 checkpoint 3: migration 000010 adds idempotent queue, SKIP LOCKED claims, lease fencing/recovery, bounded retries/backoff and job-fenced cost dispatch; executable PostgreSQL races added. Checkpoint 1 fb6037c CI runs 50194525649 and 50194566473 GREEN. Checkpoints 2/3 exact-head CI pending. Still NOT wired to session flow/provider workers; confirmation + atomic delivery settlement remain OPEN. PR #4 draft; do not merge; no live changes.

A2 checkpoint 2: service-only atomic AI cost-hold SQL + executable 50-way PostgreSQL cap/dispatch/settlement tests added. Not yet integrated into provider workers. No live changes; A2 incomplete; CI pending. Migration 000009 follows 000008.

A2 checkpoint 1: adapters + deterministic metrics added; CI pending. A1 PR #3 merged 3578581 per PM; live wiring includes 000008. A2 remains incomplete; see docs/A2_ACCEPTANCE.md. Draft only, gate closed, no live changes.

A1 scheduler checkpoint: ce35166 CI 50191904175 GREEN across verification/browser/PostgreSQL concurrency. Scheduler selected: Vercel Cron only (existing daily 06:00 UTC config), explicit activation switch after DB/env wiring, auth tests, bounded service requests, backlog failure signal and runbook in docs/A1_RETENTION_RUNBOOK.md. Finalized upload receipt fixes response-loss recovery without re-signing. This head CI pending. Remaining: live Supabase/browser/media deployment validation and deployment-owned scheduler activation/observed run + alarm wiring. PR #3 remains draft; A0 closed; no live activation/deploy/migration.

CI correction: a307432 run 50190444878 passed all existing checks but browser installation failed because ubuntu-latest is now 26.04, unsupported by pinned Playwright 1.58.2. Pin runner ubuntu-24.04; no assertions removed. Native browser checkpoint remains pending; same remaining race/SQL/scheduler/live items.

A1 native-browser/DOM test checkpoint: previous 545ede0 CI 50190133091 green. Native Chromium IndexedDB reload, cross-tab Web Lock, cap/retry and actual recorder DOM synthetic-media recovery now execute in CI; this head pending. Ended sessions retain recovery access even if finalization succeeded but local cleanup/response failed. Remaining: orphan/token + cleanup/finalization races; executable SQL concurrency; scheduler configuration/runbook; live Supabase/browser/deployment media validation. A0 closed, PR #3 draft.

## A1 recorder integration checkpoint
Recorder now uses CaptureRecovery with serialized IndexedDB snapshots, Web Lock before begin/recovery, explicit original-answer recovery, retained bytes until finalize, cap-preserving partial countdown. Five executable injected-storage behavioral cases added; these are not native-browser IndexedDB/React DOM evidence. Previous head 7849423 CI 50189421894 green. This head CI pending. Remaining: native IndexedDB/recorder UI tests; orphan/token and cleanup/finalization races; executable SQL concurrency; scheduler configuration/activation runbook; live Supabase/browser/deployment media validation. PR #3 draft; A0 closed; no live changes.

## A1 recovery foundation checkpoint
Added transactional IndexedDB capture storage and browser-owned origin-wide Web Lock primitives. Unsupported browsers fail closed. This checkpoint is foundation only: recorder integration, tests, partial-cap recovery, SQL races/orphans and scheduler remain OPEN. CI pending. PR #3 remains draft; no live changes.

## A1 deletion-audit checkpoint (partial; supersedes migration uncertainty)
PM confirms NO migrations applied; 000001-000007 + seed tonight, 000008 only after A1 merge. Added service-only audio_mark_deleted RPC: session-before-attempt lock order, expiry guard, idempotent receipt, metadata + audit atomic transaction, active-slot release. Worker calls RPC only after Storage API removal and now propagates failure-log errors. No SQL Storage deletion. Daily cleanup approval and 24h lag target recorded in ADR; scheduler choice/activation still pending. IndexedDB/recovery, partial-cap preservation, orphan/token races, executable SQL concurrency tests and deployment media validation remain OPEN. No acceptance-complete claim; PR #3 draft, release gate closed, no live changes. Final-head CI pending.

## Current settlement checkpoint (supersedes earlier wall-time/expiry statements)
Verified media duration and SHA-256 now flow through locked SQL settlement; stop no longer charges wall time; finalized expiry anchored to immutable upload creation. Retry uses persisted inspection. CI 50187617266 passed only the earlier packet checkpoint; final-head CI pending. Recovery/cap persistence/orphans/concurrency and release validation are NOT complete. See docs/A1_ACCEPTANCE.md. PR #3 stays draft/unmerged.

## A1 recorded navigation checkpoint (still incomplete)
Mounted RecordedSession instead of text SessionAnswers behind unchanged closed A0 gate. Owner-filtered server state provides saved-answer IDs only; replay uses private proxy. Question navigation locks during recording/upload/unsaved capture. Recorder blocks save/retake while stop acknowledgement is pending. Static wiring regressions added; not browser proof. Consent/preflight implemented in preceding commits. Outstanding: authoritative media-time ledger, IndexedDB recovery and safe stale-attempt UX, mid-answer save at cap, upload-anchored retention/orphans and live DB/browser tests. Current active-attempt guard intentionally fails closed instead of silently stopping another tab. A2 untouched; PR #3 remains draft/unmerged. Final CI pending.

## A1 local mic preflight checkpoint
Added RecordingPreflight to /practice: approved consent before getUserMedia, local test record/replay, explicit heard-voice confirmation and Start disabled until successful test. Test audio is not uploaded; no session/reservation action runs on mic denial. Start action requires consent version and preflight acknowledgement before createPilotSession (client acknowledgement is not cryptographic hardware proof). Public A0 gate remains false. Added STATIC regression tests; real-browser verification and remaining A1 recorder/navigation/media ledger/recovery/retention work are still outstanding. PR #3 draft/unmerged; no live DB/deploy; A2 untouched. Final-head CI pending.

## A1 consent continuation checkpoint
PM supplied approved copy and checkbox label verbatim; stored in ADR-0007 and UI constants with exact-match regression assertions. Missing-consent-copy blocker resolved. Remaining A1 acceptance work is NOT complete; recorder/navigation, pre-reservation preflight, media-time accounting/recovery/cap, upload-anchored retention/orphans and live verification remain outstanding. PR #3 stays draft/unmerged, A0 gate stays closed, A2 untouched. No production migration/deploy/provider call. Final-head CI pending.

## A1 CI correction
Run 50186357794: lint/typecheck passed; 145/146 unit tests passed; schema inventory omitted two newly approved A1 tables. Extend inventory/owner/RLS assertions to recording_sessions and audio_attempts (do not remove checks). Final-head CI pending. A1 remains incomplete; all blockers below still apply.

## A1 engineering checkpoint (INCOMPLETE — do not merge/release)
Branch engineering/a1-recording-20261217; base main 8ac979d. PR #2 merged per PM.
Added private interview-audio schema draft (migration 000008; PM must confirm number), immutable server-issued upload paths, owner/expiry-checked playback proxy, serialized recording ledger RPCs, MediaRecorder component, ffprobe validation boundary, retryable expiry cleanup endpoint + daily cron declaration, and unit tests.
A0 start/complete gate remains false; direct audio begin also gated. No feature enabled on live site. Vercel deployment remains PM-owned.

### Outstanding A1 acceptance blockers (not deferred to A2)
- RESOLVED: exact approved recording consent and label supplied by PM; recorded verbatim in ADR-0007 and UI.
- Mount recorder in question navigation and implement pre-session mic recording/replay preflight BEFORE allowance reservation. Current component is not mounted.
- Persist/recover local capture chunks across reload/interruption and provide explicit stale-attempt recovery UX without stopping another active tab.
- Replace conservative server wall-time accounting with verified cumulative recorded-media accounting and persist measured durations; current ledger includes begin/stop network delay and cannot claim exact recorded time.
- Streaming/chunked transport/browser spike: full 24-minute capture may exceed Vercel request/memory or 25 MiB bucket constraints; ffprobe must be bundled/configured and support actual MediaRecorder WebM without duration metadata.
- End-to-end six-question/time-cap capture completion state, keep final partial answer, unreached labels. A2 handles summary/feedback, not recorder correctness.
- Harden finalize concurrency/idempotency so stale retries cannot select an earlier take after a later take; bind validated media digest/duration to finalization.
- Retention: anchor expiry to actual immutable Storage upload creation, not attempt start; audit+settlement atomicity, orphan scan, stale signed-upload token handling and cleanup/backlog alarms. Daily cron means deletion occurs on next sweep, not exactly at seven days; playback expires independently.
- Actual Supabase migration/RLS/two-user/concurrency tests and real-browser mic-denial/reload/mid-answer-cap/upload smoke.
Local dependency/test/build execution not performed. CI status must be inspected on exact final head; primitive/mock tests are not browser or DB proof. No production migration, provider call, or deploy performed.
A2 remains unstarted (transcription/metrics/durable jobs/budget reservations).

## PR #2 CI correction checkpoint
PR #1 is merged to main (5be6137); PR #2 targets main. Updated tests/unit/stories.test.tsx to assert included pace/filler feedback, recording setup pending, and absence of the obsolete locked-audio label. No runtime, migration or deployment changes. Previous PR CI run 50183655357 failed at this stale assertion; new-head CI pending at commit creation. Local tests not run. PM retains merge/deployment ownership.

> Current authority: ADR-0007-recorded-pilot.md. Recording REQUIRED; up to 6 questions OR 24 recorded minutes, whichever comes first; no per-answer deadline. Raw audio 7 days; keep accounts; $1/session AI ceiling and $50/month app AI ceiling. A0 blocks interview start/completion until A1/A2. Sunny owns PR #1 and migration 000007.

# Engineering handoff — 2026-12-17
Branch: engineering/pilot-auth-story-20261217; base d02890355d40afa6a0af1e3dc84f7d673f795ddf.
Commits: ec68a8f authorization; faf0d44 Story/dashboard; subsequent docs checkpoint.
Roles: Irene directs; Sunny manages/integrates/verifies/deploys; ChatGPT engineers.

## Setup / merge
Do not deploy Story against only migrations 000001–000006. Apply 000007 on isolated staging/local first, then production before app rollout after approval. Existing seed required. No auth-patch migration.
Run npm ci, npm run lint, npm run typecheck, npm run test:unit, npm run test:integration, npm run build, npm run verify:checkpoint. Inspect actual CI results; new tests have not been executed locally here.
No secrets in chat/repo. PILOT_OPEN must remain false for invite-only operation.

## Acceptance criteria and required behavioral verification
1. Anonymous, invalid-auth, unverified-email and non-invited callers cannot issue grants. Forged runtime owner/email arguments are ignored; authenticated identity owns issuance. Repeat issuance does not duplicate grant.
2. Invited pilot can save first Story, reload, edit, reload again; revisions increment only on changed saves, retrying identical edit does not append.
3. Parallel first saves from two tabs create exactly one story. Second story cannot be added through UI OR direct authenticated RPC/table insert.
4. User B cannot read/change User A Story or revisions; forged storyId yields not found. Anonymous cannot execute write RPC. Revoked/expired/no pilot grant cannot write.
5. Exhausting the interview session does not remove the independent one-story save/edit access.
6. Stale changed edit is rejected; no silent overwrite. Reload explicitly before retry. Title/body save atomically.
7. Full dashboard persists, Story count is real (unavailable on load failure), Story link works, audio is required but unavailable until A1/A2, human feedback stays unavailable; no checkout/prices or feedback enforcement.
8. Account still signs in after allowance exhaustion/nonconversion; no patient-information warning added.
9. End-to-end signup→verify→onboarding→up to 6 recorded answers or 24 recorded minutes→per-question feedback+summary plus Story save/edit, including a tester invited after account creation. Verify actual provider and configured budgets on deployment.

## Risks and boundaries
No database/browser tests executed here; static SQL checks are not DB authorization tests. Existing integration live test remains unimplemented; do not claim coverage.
RPC secures Story insert/update; owner delete policy is retained, no delete UI. Paid Story access not enabled. Existing multiple-story data is not deleted; creation is blocked if any exists.
First-create response-loss retry returns one-story-limit error rather than duplicating content; reload shows successful save. Content size is bounded; revision storage grows with edits and retention remains unapproved.
Story read currently loads latest revision per saved Story, including dashboard load; suitable for one-story pilot, optimize before paid scaling.
Existing session settlement remains on submit, not delivery; do not represent this branch as changing it.
No production migration/deploy was performed.

## Next engineering
Fix verification failures first. Then session settlement-on-delivery + durable job claiming/leases/recovery and retries; concurrent budget reservation; synthetic feedback-quality evaluation in both explanation languages; privacy/export/deletion implementation after director retention decisions. Payments/paid allowances remain blocked on approval.

A1 packet-validation checkpoint: see docs/A1_ACCEPTANCE.md. A1 is still in_progress; not acceptance-complete. Live tests deferred, other engineering blockers remain. Final-head CI must be checked; PR #3 stays draft/unmerged.

A2 continuation: PM reports live 000001-000008/seed/Auth/keys verified. Engineering 000009+ remains unapplied here. Fixing exact-head scheduler typing and bilingual settlement lookup; remaining budget/recovery/alarm gates still open. No activation or release.

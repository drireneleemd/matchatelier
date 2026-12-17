## PR #2 CI correction checkpoint
PR #1 is merged to main (5be6137); PR #2 targets main. Updated tests/unit/stories.test.tsx to assert included pace/filler feedback, recording setup pending, and absence of the obsolete locked-audio label. No runtime, migration or deployment changes. Previous PR CI run 50183655357 failed at this stale assertion; new-head CI pending at commit creation. Local tests not run. PM retains merge/deployment ownership.

> Current authority: ADR-0007-recorded-pilot.md. Recording REQUIRED; up to 6 questions OR 24 recorded minutes, whichever comes first; no per-answer deadline. Raw audio 7 days; keep accounts; $1/session AI ceiling and $50/month app AI ceiling. A0 blocks interview start/completion until A1/A2. Sunny owns PR #1 and migration 000007.

# Build state — engineering checkpoint 2026-12-17
Branch: engineering/pilot-auth-story-20261217. Base: d02890355d40afa6a0af1e3dc84f7d673f795ddf.
Roles: Irene director/CEO; Sunny PM; ChatGPT engineer.

## Implemented on this branch, NOT release-verified
- ec68a8f: pilot-grant action accepts no identity parameters; obtains verified authenticated user before privileged client use; updated onboarding/practice callers; 9 mocked action tests added.
- faf0d44: one-story pilot save/edit, revisioned atomic authenticated RPC, per-owner concurrent-create lock, stale edit protection, owner checks and grant eligibility; dashboard shows real Story count/access, audio locked; 4 validation/render/static migration tests added.
- Migration 20261217000007_pilot_story.sql required for Story writes. Existing 000001–000006 + seed unchanged.
- Story content not sent to AI in this slice. No new warning, pricing, billing, feedback-enforcement or account-expiry mechanism.

## Verification
Prior main baseline reported 110/110 unit tests. Do not carry this forward as verification of these commits.
Local npm/build/database tests not run here: private source is accessed through connector; runtime has no installed project/dependencies. GitHub CI push run 50181057720 was queued when checked. No green CI result claimed.
New tests: nine mocked authorization cases, four Story validation/render/static-SQL cases. SQL text checks do NOT prove actual RLS/concurrency behavior.
No Supabase migration, real OpenAI call, browser smoke or production deployment performed by engineering in this turn.
Existing integration suite is mostly file-presence and an unimplemented skipped live-isolation test; existing AI script is not a substitute for real feedback evaluation.

## Current release gates
PM applies migrations 000001–000006 + seed and auth/env wiring; isolated staging/local DB must additionally apply 000007 and pass docs/HANDOFF.md checks before Story release.
CI lint/typecheck/unit/build/checkpoint must pass on final head. Verify two-user isolation and parallel Story saves with authenticated clients.
Director-approved account retention does not settle content retention/deletion. No automatic cleanup added.
Session settlement is still on submission, not on feedback delivery. Durable jobs, atomic budget cap and feedback evaluation remain next engineering priorities.

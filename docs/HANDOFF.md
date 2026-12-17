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

## Runtime implementation supersedes foundation-only checkpoints below
Migrations 000030/31 and runtime now implement Start/resume, dynamic questions, stop and paid lock. Free claim is lifetime and not released on abandon/zero answers; historical started legacy sessions count as used for new free access. Existing active legacy sessions resume unchanged; existing reports/jobs retain historical contract. Legacy balances are preserved separately and never converted. Payment truth is service-managed paid_review_entitlements; pilot/admin grants permit invitation access only, not payment. New paid v3 sessions require an active verified entitlement. Checkout integration remains separate work.

No question-count ceiling; bank exhaustion cycles least-used eligible questions. Thirty-minute cumulative recording and unchanged $1/session/$50 monthly provider caps remain authoritative. Budget exhaustion pauses processing without losing checkpoints or fabricating a completed report. Exact-head CI acceptance pending.

## Director reconciliation approval (supersedes cost-approval blocker below)
Actual-usage reconciliation approved; $1/session and $50/month remain unchanged. Explicit token receipts settle at reviewed tariffs rounded up to integer microUSD; unknown dispatched charges retain holds. Migration 000029 and worker implement analysis receipt settlement; existing transcription explicit-duration settlement remains. Vendor invoices remain final billing truth; no cached-input discount assumed. SQL regression covers concurrent/idempotent settlement, conflicts, stale lease, authorization, immutable receipts, unknown hold retention and cap enforcement.

Credit conversion OPTIONS ONLY, no balance mutation: (A) preserve legacy question credits for legacy sessions and issue separately approved future session entitlements; (B) audited 6:1 conversion with residual credits preserved separately; (C) audited monetary-value conversion after pricing/refund terms approval. None selected. Positive/admin/campaign balances never establish payment. Full v3 lifecycle/UI/report locks remain incomplete.

# ADR-0014: time-capped sessions and paid comprehensive assessment
Status: Director product decision accepted; implementation IN PROGRESS, not activated.
Supersedes question-count selection and free comprehensive access in ADR-0010 and older pilot wording for future v3 sessions. Existing sessions/jobs/reports retain their historical contract.

## Approved contract
One session has no question-count ceiling, a cumulative 30-minute recorded-media cap including retakes, and may be stopped anytime. This retains the previously approved recorded-time (not wall-clock) semantics.
At least five distinct completed, confirmed, nonblank answers provide enough data for comprehensive review. Drafts, question selection and retakes do not increase the count.
Free non-paid users receive one session and per-question feedback only. Comprehensive report and assessment score remain locked with "Upgrade to unlock" even at five or more answers. Under five, show insufficient-data explanation as well as any applicable upgrade lock. Paid status alone never bypasses the five-answer threshold.
Setup popup must highlight both conditions before Start. UI/coaching en/zh-Hant; questions, answers and suggested performance text remain English.

## Authorization and migration
Never infer payment from admin role, director identity, pilot/campaign grants, a positive credit balance or a browser flag.
Migration 000028 adds private server-managed paid-review entitlements, immutable owner-readable session policy snapshots, and a unique lifetime free-session claim. It does NOT activate v3 Start or change legacy balances.
Future Start must lock the owner, resolve verified payment, claim the free session and snapshot policy atomically with session creation; retries/resume must not consume another session. A verified billing event or audited support action is required for entitlement mutation. No checkout integration is claimed.
Historical grant/ledger IDs, quantities and timestamps remain unchanged. Existing in-progress and queued sessions must not be silently converted. Paid legacy-credit conversion, partial balances, abandon/refund and existing free-use reconciliation require explicit migration rules before rollout; do not guess them.

## Cost and credit implications: release blockers
The current analysis worker retains the full per-call cost ceiling after dispatch rather than reconciling provider receipts. At the reviewed $0.50 analysis ceiling, two calls retain $1 before transcription costs; a five-answer review needs at least five answer calls plus one summary call. Unlimited question count makes this mismatch worse. Existing $1/session and $50/month caps MUST NOT be raised or bypassed implicitly.
Required: persist actual provider usage/receipts and reconcile holds safely, including unknown-cost dispatches, retries, fallback and minimum transcription billing; or obtain an explicitly approved alternative bounded architecture/envelope. Thirty minutes bounds audio duration, not the number of provider calls.
Question-credit settlement cannot simply charge each answer anymore. Decide the conversion of unused legacy question credits into sessions and handling of partial balances. Do not issue duplicate grants or assume all director/admin allowances are paid.
No pricing, new budget, payment capability or credit conversion is authorized by this foundation.

## Implementation checkpoint (not feature acceptance)
Implemented: pure policy/counting, complete bilingual policy copy, additive authorization schema, unit and SQL regressions.
NOT implemented: v3 atomic Start/resume/settle, dynamic question append beyond six, stop-anytime integration, selector/credits UI replacement, worker/publication/report enforcement of paid lock, actual-cost reconciliation, historical free-use reconciliation.
No new runtime path consumes these tables yet. Current UI still follows legacy behavior. Do not deploy/enable v3 based on green foundation CI.

## Required acceptance before ready
- Atomic double-click/concurrent Start/resume and one-free-session enforcement, including historical usage and audited failures.
- Dynamic seventh and later questions, category balancing, bank exhaustion behavior without a hidden six-question cap.
- Stop at 0/1/4/5/7 answers; cap boundary and final partial recording preserved; retakes share time.
- Paid/free x 0/4/5/7 completed-answer matrix at worker, publication, RLS/API and rendered UI. No locked summary/score in HTML or serialized payloads; no paid summary call for free users.
- Bilingual popup, setup/dashboard/history/landing/report copy; no remaining 1-6 selector or question-credit promises on v3 routes.
- Legacy migration/balance reconciliation, queued-job compatibility, exact-head full CI and browser/SQL concurrency receipts.
- Cost receipts and cap-exhaustion/recovery tests; physical-mic/provider acceptance remains PM-owned.

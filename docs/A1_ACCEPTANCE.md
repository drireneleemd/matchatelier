# A1 acceptance ledger
A1 remains in_progress, NOT acceptance-complete. PR #3 draft/unmerged; A0 closed, A2 unchanged.

## Implemented in this continuation
- Full bounded packet scan instead of container duration: supports duration-headerless WebM.
- Single audio stream validation, measured duration and SHA-256 passed from server inspection into SQL.
- Stop no longer charges wall time. Session/attempt locks serialize verified settlement, active attempt held until settlement, uploaded retry checks persisted inspection and does not charge/reselect again.
- Retake settles previous media before replacing bytes, so previous takes remain counted.
- Finalized expiry uses immutable storage.objects.created_at + seven days, not attempt start/finalization.
- CI installs ffmpeg/ffprobe; synthetic 24-minute piped WebM, fragmented MP4 and malformed-media tests plus route boundary mocks.
- Migration 000008 edited as an unmerged draft; do not apply over an already-applied copy. PM must confirm staging state before applying.

## Still blocking engineering acceptance
1. IndexedDB chunk persistence and reload recovery, multi-tab-safe interrupted-attempt recovery.
2. Preserve pending final partial answer across reload/time cap; stopped UI must not reset apparent remaining time to pre-settlement total.
3. Orphan sweep, stale signed-token races, atomic deletion audit/failure counts, cleanup backlog alerts.
4. True finalization concurrency tests and actual SQL execution. Mock/static tests are NOT DB proof.
5. Real browser long capture and deployed ffprobe/transport/resource validation.
6. Retake UX currently saves/counts the old take then requires another Record click; validate six-question behavior before acceptance.

## Verification
CI run 50187617266 passed on 85118c4 (packet validation checkpoint). It is NOT proof of later settlement changes.
Final head CI must be inspected independently. Live Supabase/browser tests remain pending PM wiring; the engineering gaps above are not live-test-only deferrals.

## Director decision before release
Existing daily cron cannot enforce physical deletion at the seven-day boundary. PM/director must choose a supported scheduler and explicit deletion-lag/error budget with monitoring/escalation, or approve revised SLA/copy. Approved consent remains unchanged. No infrastructure purchase or deployment authorized.

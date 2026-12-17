# A1 acceptance ledger
A0 remains closed. PR #3 remains draft, unmerged; A2 unchanged.

## Packet validation checkpoint
Replaced container-header duration lookup with bounded full packet scan, single-audio-stream check, and SHA-256 inspection result. Added missing-header/invalid-timing/24-minute synthetic packet regressions.
This is NOT evidence of a real 24-minute MediaRecorder capture or deployed executable availability.

## Still blocking engineering acceptance
1. Wire inspection digest and measured duration into serialized SQL settlement; current stop ledger still uses wall time.
2. IndexedDB chunk persistence, reload recovery and multi-tab-safe takeover.
3. Preserve final partial answer through time-cap reload and finalization.
4. Upload creation anchored retention, orphan sweep/token races and atomic deletion audit.
5. Latest-take finalization ordering, retry idempotency and real concurrency tests.
6. Real long-capture executable/transport/resource validation.

Live Supabase/browser tests remain separately pending PM wiring. Do not label the above engineering gaps as live-test-only deferrals.

## Director decision required before release
Approved consent promises raw-audio deletion after seven days. Existing daily cron cannot guarantee deletion at the seven-day boundary. PM/director must select an appropriately frequent supported scheduler plus monitoring/escalation, or explicitly approve a different deletion SLA/copy. Do not silently weaken approved wording. No infrastructure purchase or consent change authorized by this checkpoint.

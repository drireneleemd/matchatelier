# A2 atomic cost-hold checkpoint
SQL foundation only, NOT provider integration or completed A2.
Migration 000009 follows merged 000008. Do not apply live without PM approval.
Service-only cost table and RPCs; fixed 1,000,000 microUSD/session lifetime and 50,000,000 microUSD/app UTC calendar month.
All cost transitions serialize under a transaction advisory lock. Holds count their entire ceiling until known billed cost is settled. Unknown outcomes retain full hold. Each network attempt needs a fresh ID and conservative verified ceiling. Dispatch authorization is at-most-once; a lost response is NOT permission to call the provider.
Undispatched holds may release; dispatched holds never expire/release automatically. Dispatch moves month attribution if reservation waited across UTC month boundary.
Financial history restricts parent session deletion; future account deletion must retain/anonymize spend before deleting parents.
Worker wiring, verified pricing ceilings (including transcription), durable job fences, confirmation and delivery settlement remain open.
New executable tests cover parallel session holds, duplicate/conflicting IDs, exactly-one dispatch, unknown retention, settlement bounds/retries, release, service-only access, and 50-way month contention.
CI must be green on exact head. This is not live Supabase proof.

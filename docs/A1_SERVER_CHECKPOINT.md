# A1 server race checkpoint

Previous 18936a8 / CI 50191426877 green, including native browser + actual recorder DOM with synthetic media/network.

This head adds terminal deletion claims under the session/attempt lock order before any Storage remove, denies later finalize/upload, reserves signed-upload safety window before signing (2h validity + 10m request margin; near expiry denied), and inventories aged metadata-free/tombstone objects using Storage API removal only. Existing 000008 edited because PM confirms unapplied; never reapply a changed migration to an installed database.

Executable PostgreSQL 16 CI applies the ACTUAL recording migration against minimal prerequisite fixtures, with multiple concurrent psql clients: parallel begin, duplicate/stale finalize, cleanup/finalize, token safety, idempotent deletion receipt, orphan inventory, cross-owner RLS and service-only RPC. This is not full 000001-000008 Supabase migration/auth/Storage HTTP validation. This head CI pending.

Remaining: green server-race/SQL checkpoint; scheduler wiring/activation runbook; live Supabase/browser/deployment media validation. PR #3 draft; A0 closed; no production changes.

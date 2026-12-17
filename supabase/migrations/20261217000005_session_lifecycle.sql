-- B05 session lifecycle additions.
-- * 'abandoned' status: user abandons an active session; the server
--   releases the entitlement reservation so the pilot is restored.
-- * sessions.idempotency_key: create is double-click safe; a racing
--   second insert with the same (owner, key) is rejected and the
--   server returns the existing session instead of consuming twice.
-- Apply with migrations 000001-000004 + seed.sql (docs/AUTH.md).

alter table public.sessions
  drop constraint sessions_status_check;
alter table public.sessions
  add constraint sessions_status_check
  check (status in ('draft','in_progress','submitted','analyzing',
                    'completed','failed','abandoned'));

alter table public.sessions
  add column idempotency_key text;

create unique index sessions_owner_idempotency_key_idx
  on public.sessions (owner_id, idempotency_key)
  where idempotency_key is not null;

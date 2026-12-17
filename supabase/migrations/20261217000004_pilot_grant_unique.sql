-- B03: one pilot grant per user, enforced at the DB level so concurrent
-- issuance is idempotent (loser gets a unique violation and re-reads).
create unique index if not exists grants_one_pilot_per_owner
  on public.grants (owner_id) where source = 'pilot';

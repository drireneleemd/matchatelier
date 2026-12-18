-- Explicit profile upsert privileges; do not depend on hosted platform default grants.
-- Existing profiles_*_own RLS policies still restrict every operation to auth.uid().
grant select, insert, update on public.profiles to authenticated;
-- No anonymous privileges, no context-function execute grant, no other table changes.

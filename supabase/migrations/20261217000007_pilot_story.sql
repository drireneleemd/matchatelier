-- Pilot Story writes are atomic RPC-only. Existing owner-read policies stay.
begin;
drop policy stories_insert_own on public.stories;
drop policy stories_update_own on public.stories;
drop policy story_revisions_insert_own on public.story_revisions;
-- Keep owner delete; deletion is not an additional stored slot.
revoke insert, update on public.stories from anon, authenticated;
revoke insert, update, delete on public.story_revisions from anon, authenticated;

create function public.save_pilot_story(
  p_story_id uuid, p_title text, p_text text, p_base_revision integer
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid;
  latest integer;
  old_title text;
  old_body jsonb;
begin
  if uid is null then raise exception 'Sign in required'; end if;
  if p_title is null or char_length(btrim(p_title)) not between 1 and 160
     or p_text is null or char_length(btrim(p_text)) not between 1 and 12000
     or p_base_revision is null or p_base_revision < 0 then
    raise exception 'Invalid story';
  end if;
  -- Serialize all Story writes for this user, including concurrent creates.
  perform pg_advisory_xact_lock(hashtextextended(uid::text, 170007));
  if not exists (
    select 1 from public.grants g where g.owner_id = uid and g.source = 'pilot'
      and g.status in ('active', 'exhausted') and g.starts_at <= now()
      and (g.expires_at is null or g.expires_at > now())
  ) then raise exception 'Pilot Story access is not available'; end if;
  if p_story_id is null then
    if exists (select 1 from public.stories where owner_id = uid) then
      raise exception 'Your pilot includes one saved story. Edit your existing story.';
    end if;
    if p_base_revision <> 0 then raise exception 'Reload your story before saving'; end if;
    insert into public.stories(owner_id, title)
      values(uid, btrim(p_title)) returning id into sid;
    latest := 0;
  else
    select id, title into sid, old_title from public.stories
      where id = p_story_id and owner_id = uid for update;
    if sid is null then raise exception 'Story not found'; end if;
    select revision_no, body into latest, old_body from public.story_revisions
      where story_id = sid and owner_id = uid order by revision_no desc limit 1;
    latest := coalesce(latest, 0);
    -- Idempotent retry after response loss, but never clobber changed text.
    if old_title = btrim(p_title) and old_body = jsonb_build_object('text', btrim(p_text))
      then return sid; end if;
    if latest <> p_base_revision then
      raise exception 'This story changed in another tab. Reload before saving.';
    end if;
    update public.stories set title = btrim(p_title) where id = sid and owner_id = uid;
  end if;
  insert into public.story_revisions(owner_id, story_id, revision_no, body)
    values(uid, sid, latest + 1, jsonb_build_object('text', btrim(p_text)));
  return sid;
end $$;
revoke all on function public.save_pilot_story(uuid,text,text,integer) from public, anon;
grant execute on function public.save_pilot_story(uuid,text,text,integer) to authenticated;
commit;

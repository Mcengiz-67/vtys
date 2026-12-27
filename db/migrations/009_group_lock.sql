create function sana_lock_group_calendars(target uuid) returns integer
 language plpgsql security definer set search_path=pg_catalog as $$
declare owner uuid; revision integer; member uuid;
begin
 select owner_id,version into owner,revision from public.shared_groups
  where id=target and active and expires_at>now() for update;
 if owner is distinct from public.sana_actor() or owner is null or not public.sana_group_access(target,true) then
  raise exception 'Onaylı grup sahibi gerekli' using errcode='42501';
 end if;
 if exists(select from public.shared_group_members where group_id=target and status='active' and consent_at is null) then
  raise exception 'Grup onayı değişti' using errcode='40001';
 end if;
 for member in select user_id from public.shared_group_members where group_id=target and status='active' order by user_id loop
  perform pg_advisory_xact_lock(hashtextextended(member::text,1));
 end loop;
 return revision;
end $$;
alter function sana_lock_group_calendars(uuid) owner to db_group_owner;
grant execute on function sana_lock_group_calendars(uuid) to db_gateway;
